/**
 * LEDGER MODEL (Double-Entry Accounting)
 * Represents the immutable, append-only chronological record of financial movements.
 * 
 * ARCHITECTURE & FINTECH STANDARDS:
 * 1. Double-Entry System: For every single Transaction, the system must write two Ledger entries: 
 *    a Debit (money leaving the sender) and a Credit (money entering the receiver). 
 *    The sum of all ledger entries across the entire database must always equal zero.
 * 2. Immutable Event Sourcing: Records in this collection are strictly append-only. 
 *    They should NEVER be updated or deleted. To fix a mistake, a new "reversal" ledger entry is added.
 * 3. Dynamic Balance Calculation: A user's account balance is calculated dynamically by summing 
 *    up all their specific Ledger entries, completely eliminating race conditions.
 */

const mongoose = require('mongoose');

const ledgerSchema = new mongoose.Schema({

    account:{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'account',
        required: [true, "Ledger must be associated with an account"],
        index: true,
        immutable: true
    },
    amount:{
        type: Number,
        required: [true, "Ledger must have an amount"],
        immutable: true
    },
    transaction:{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'transaction',
        required: [true, "Ledger must be associated with a transaction"],
        index: true,
        immutable: true
    },
    type:{
        type: String,
        enum: {
            values: ["CREDIT", "DEBIT"],
            message: "Ledger type must be either CREDIT or DEBIT"
        },
        required: [true, "Ledger must have a type"],
        immutable: true
    }
})

// Prevent any modifications or deletions to the ledger entries coz they are immutable and should not be changed once created.
function preventLedgerModification() {
    throw new Error("Ledger entries are immutable and cannot be modified or deleted.");
}
// Apply the pre hooks to prevent modifications or deletions
ledgerSchema.pre('findOneAndUpdate', preventLedgerModification);
ledgerSchema.pre('updateOne', preventLedgerModification);
ledgerSchema.pre('deleteOne', preventLedgerModification);
ledgerSchema.pre('remove', preventLedgerModification);
ledgerSchema.pre('deleteMany', preventLedgerModification);
ledgerSchema.pre('updateMany', preventLedgerModification);
ledgerSchema.pre("findOneAndDelete", preventLedgerModification);
ledgerSchema.pre("findOneAndReplace", preventLedgerModification);


const ledgerModel = mongoose.model('ledger', ledgerSchema);

module.exports = ledgerModel;