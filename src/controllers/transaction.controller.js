/**
 * TRANSACTION CONTROLLER (The Banking Engine)
 * Handles the core business logic for transferring funds securely between accounts.
 * 
 * ARCHITECTURE & FINTECH STANDARDS:
 * 1. ACID Compliance: Uses MongoDB Sessions to ensure the "All-or-Nothing" rule. 
 *    If a transfer fails mid-way, the entire transaction is rolled back. No money is lost.
 * 2. Idempotency: Intercepts duplicate requests using `idempotencyKey` to strictly 
 *    prevent double-spending (e.g., if a user double-clicks the transfer button).
 * 3. Event Sourcing: Uses an append-only ledger for dynamic balance calculation, 
 *    avoiding the vulnerabilities and race conditions of a static balance field.
 */

const transactionModel = require("../models/transaction.model");
const ledgerModel = require("../models/ledger.model");
const accountModel = require("../models/account.model");
const emailService = require("../services/email.service");
const mongoose = require("mongoose");

/**
 * CORE CONTROLLER: createTransaction (Peer-to-Peer Transfer)
 * Executes a standard money transfer between two active users.
 * 
 * THE 10-STEP TRANSFER FLOW:
 * 1. Validate request payload
 * 2. Enforce idempotency (Prevent duplicate processing)
 * 3. Verify account statuses (Must be ACTIVE)
 * 4. Derive real-time sender balance from ledger
 * 5. Initialize transaction record (PENDING)
 * 6. Execute DEBIT ledger entry
 * 7. Execute CREDIT ledger entry
 * 8. Commit transaction (COMPLETED)
 * 9. Finalize MongoDB session
 * 10. Dispatch asynchronous email notification
 */
async function createTransaction(req, res) {

    // 1. Validate request
    const { fromAccount, toAccount, amount, idempotencyKey } = req.body;

    if (!fromAccount || !toAccount || !amount || !idempotencyKey) {
        return res.status(400).json({ 
            message: "FromAccount, toAccount, amount and idempotencyKey are required"
        });
    }

    const fromUserAccount = await accountModel.findOne({ _id: fromAccount });
    const toUserAccount = await accountModel.findOne({ _id: toAccount });

    if (!fromUserAccount || !toUserAccount) {
        return res.status(400).json({
            message: "Invalid fromAccount or toAccount"
        });
    }

    // 2. Validate idempotency key to prevent double-spending
    const isTransactionAlreadyExists = await transactionModel.findOne({ idempotencyKey: idempotencyKey });

    if (isTransactionAlreadyExists) {
        if (isTransactionAlreadyExists.status === "COMPLETED") {
            return res.status(200).json({
                message: "Transaction already processed",
                transaction: isTransactionAlreadyExists
            });
        }
        if (isTransactionAlreadyExists.status === "PENDING") {
            return res.status(200).json({ message: "Transaction is still processing" });
        }
        if (isTransactionAlreadyExists.status === "FAILED") {
            return res.status(500).json({ message: "Transaction processing failed, please retry" });
        }
        if (isTransactionAlreadyExists.status === "REVERSED") {
            return res.status(500).json({ message: "Transaction was reversed, please retry" });
        }
    }
    
    // 3. Check account status
    if (fromUserAccount.status !== "ACTIVE" || toUserAccount.status !== "ACTIVE") {
        return res.status(400).json({
            message: "Both fromAccount and toAccount must be ACTIVE to process transaction"
        });
    }

    // 4. Derive sender balance from ledger dynamically
    const balance = await fromUserAccount.getBalance();

    if (balance < amount) {
        return res.status(400).json({
            message: `Insufficient balance. Current balance is ${balance}. Requested amount is ${amount}`
        });
    }

    // Declare transaction outside the try block so it remains accessible for the final API response
    let transaction;
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        // 5. Create transaction (PENDING)
        // Mongoose requires an array when passing session options to .create(). 
        // We use [0] to extract the created document from that array.
        transaction = (await transactionModel.create([{
            fromAccount,
            toAccount,
            amount,
            idempotencyKey,
            status: "PENDING"
        }], { session }))[0];

        // 6. Create DEBIT ledger entry (Money leaves sender)
        const debitLedgerEntry = await ledgerModel.create([{
            account: fromAccount,
            amount: amount,
            transaction: transaction._id,
            type: "DEBIT"
        }], { session });

        // --- CHAOS TESTING (Simulated Network Delay) ---
        // Tests ACID compliance. If the server times out or crashes here, 
        // the MongoDB session will automatically rollback the DEBIT entry above.
        await (() => {
            return new Promise((resolve) => setTimeout(resolve, 15 * 1000));
        })();

        // 7. Create CREDIT ledger entry (Money enters receiver)
        const creditLedgerEntry = await ledgerModel.create([{
            account: toAccount,
            amount: amount,
            transaction: transaction._id,
            type: "CREDIT"
        }], { session });

        // 8. Mark transaction COMPLETED
        await transactionModel.findOneAndUpdate(
            { _id: transaction._id },
            { status: "COMPLETED" },
            { session }
        );
        
        // 9. Commit MongoDB session (Lock in the changes permanently)
        await session.commitTransaction();
        session.endSession();

    } catch (error) {
        // THE ROLLBACK: Abort the session on any failure. No partial data is saved.
        await session.abortTransaction();
        session.endSession();
        
        return res.status(400).json({
            message: "Transaction is Pending due to some issue, please retry after sometime",
        });
    }

    // 10. Send email notification
    // Placed outside the try/catch block to guarantee emails are ONLY sent upon successful DB commits.
    await emailService.sendTransactionEmail(req.user.email, req.user.name, amount, toAccount);

    transaction.status = "COMPLETED";
    
    return res.status(201).json({
        message: "Transaction completed successfully",
        transaction: transaction
    });
}

/**
 * ADMIN CONTROLLER: createInitialFundsTransaction (Central Bank Injection)
 * Exclusively used by the System User to inject fiat currency into the ecosystem.
 * Bypasses standard balance checks, acting as the infinite source of truth.
 */
async function createInitialFundsTransaction(req, res) {

    const { toAccount, amount, idempotencyKey } = req.body;

    if (!toAccount || !amount || !idempotencyKey) {
        return res.status(400).json({
            message: "toAccount, amount and idempotencyKey are required"
        });
    }
    
    const toUserAccount = await accountModel.findOne({ _id: toAccount });

    if (!toUserAccount) {
        return res.status(400).json({
            message: "Invalid toAccount"
        });
    }
    
    // Identify the Central Bank (System User) from the authenticated request
    const fromUserAccount = await accountModel.findOne({
        user: req.user._id
    });

    if (!fromUserAccount) {
        return res.status(400).json({
            message: "System user account not found"
        });
    }

    
    // Initialize MongoDB Transaction Session
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        // Instantiate transaction without creating it yet
        const transaction = new transactionModel({
            fromAccount: fromUserAccount._id,
            toAccount,
            amount,
            idempotencyKey,
            status: "PENDING"
        });

        const debitLedgerEntry = await ledgerModel.create([ {
            account: fromUserAccount._id,
            amount: amount,
            transaction: transaction._id,
            type: "DEBIT"
        } ], { session });

        const creditLedgerEntry = await ledgerModel.create([ {
            account: toAccount,
            amount: amount,
            transaction: transaction._id,
            type: "CREDIT"
        } ], { session });

        // Update transaction state and save within the session
        transaction.status = "COMPLETED";
        await transaction.save({ session });

        // Lock in the database changes
        await session.commitTransaction();
        session.endSession();

        return res.status(201).json({
            message: "Initial funds transaction completed successfully",
            transaction: transaction
        });

    } catch (error) {
        await session.abortTransaction();
        session.endSession();
        
        return res.status(500).json({
            message: "Failed to process initial funding transaction"
        });
    }
}

module.exports = {
    createTransaction,
    createInitialFundsTransaction
};