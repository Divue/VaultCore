/**
 * ACCOUNT CONTROLLER (The Vault Manager)
 * Handles the business logic for provisioning and managing user bank accounts.
 * 
 * ARCHITECTURE & DESIGN PRINCIPLES:
 * 1. Middleware Dependency: Strictly relies on `authMiddleware` to pre-load and authenticate `req.user`. 
 *    The controller assumes the user is valid, adhering to the Single Responsibility Principle.
 * 2. Relational Mapping: Links the newly generated financial account securely to the authenticated 
 *    user's MongoDB ObjectId.
 * 3. Dynamic Balance Evaluation: Embraces event-sourcing by calculating balances dynamically 
 *    from immutable ledger entries rather than static database fields, eliminating race conditions.
 */

const accountModel = require("../models/account.model");

/**
 * CREATE ACCOUNT
 * Provisions a new financial vault (Bank Account) for the authenticated user.
 * 
 * WHY IT EXISTS: 
 * A User Profile acts only as an identity. To hold or transfer funds, a user must explicitly 
 * open a financial Account. This controller relies on the auth middleware to guarantee the request 
 * is from a verified user before initiating database writes.
 */
async function createAccountController(req, res) {

    // req.user is securely injected by authMiddleware; no token parsing is needed here.
    const user = req.user; 

    const account = await accountModel.create({
        user: user._id
    });

    res.status(201).json({
        account
    });
}

/**
 * GET USER ACCOUNTS
 * Retrieves the complete portfolio of bank accounts owned by the authenticated user.
 * 
 * WHY IT EXISTS:
 * Users may have multiple accounts (e.g., Checking, Savings). This endpoint fetches 
 * all account instances tied to their unique identity for frontend dashboard rendering.
 */
async function getUserAccountsController(req, res) {

    const accounts = await accountModel.find({ user: req.user._id });

    res.status(200).json({
        accounts
    });
}

/**
 * GET ACCOUNT BALANCE
 * Dynamically calculates the real-time balance of a specific account.
 * 
 * WHY IT EXISTS:
 * We do not store static balances to prevent database race conditions. This controller invokes 
 * the `getBalance()` instance method to sum up the immutable ledger history on the fly.
 * 
 * SECURITY NOTE: 
 * Enforces strict ownership by querying both `_id` AND `user: req.user._id`. This explicitly 
 * prevents malicious users from querying the balance of an account they do not own.
 */
async function getAccountBalanceController(req, res) {
    
    const { accountId } = req.params;

    // Security Verification: Ensure the account exists AND belongs to the requester
    const account = await accountModel.findOne({
        _id: accountId,
        user: req.user._id
    });

    if (!account) {
        return res.status(404).json({
            message: "Account not found"
        });
    }

    // Derive balance dynamically from the ledger via the schema instance method
    const balance = await account.getBalance();

    res.status(200).json({
        accountId: account._id,
        balance: balance
    });
}

module.exports = {
    createAccountController,
    getUserAccountsController,
    getAccountBalanceController
};