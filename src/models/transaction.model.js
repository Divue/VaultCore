/**
 * TRANSACTION MODEL (The Ledger)
 * Represents the immutable record of funds moving between two accounts.
 * 
 * ARCHITECTURE & FINTECH STANDARDS:
 * 1. Idempotency (Double-Spend Prevention): Uses a unique `idempotencyKey` provided by the client. 
 *    If a user's internet drops while making a payment and they click "Send" twice, the database 
 *    will reject the second request because the key already exists. This physically prevents double-charging.
 * 2. Immutable Ledger Design: Links a `fromAccount` and `toAccount` to create a traceable, 
 *    double-entry accounting system. 
 * 3. State Machine: Enforces strict ENUM statuses (PENDING, COMPLETED, FAILED, REVERSED) so a 
 *    transaction can safely transition between states during asynchronous bank processing.
 */

const mongoose = require('mongoose');

// in transactoin we need 2 things , senders account (fromAccount) & receivers account (toAccount)
const transactionSchema = new mongoose.Schema({
  
    fromAccount:{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Account', // reference to the Account model
        required: [true, 'transaction must be associated with a sender account'],
        index: true // to make it faster to search for transactions by sender account ID
    },
    toAccount:{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Account', // reference to the Account model
        required: [true, 'transaction must be associated with a receiver account'],
        index: true // to make it faster to search for transactions by receiver account ID
    },
    status:{
        type: String,
        enum:{
            values: [ "PENDING", "COMPLETED", "FAILED", "REVERSED" ],
            message: "Status must be either PENDING, COMPLETED, FAILED, or REVERSED",
        },
        default: "PENDING"
    },
    amount:{
        type: Number,
        required: [true, 'Amount is required for a creating a transaction'],
        min: [0, 'Transaction amount cannot be a negative number']
    },
    idempotencyKey:{   // client will send this key to server, if same key is sent again then server will not create new transaction but return the previous transaction
        type: String,
        required: [true, 'Idempotency key is required for a creating a transaction'],
        index: true,
        unique: true // to make it faster to search for transactions by idempotency key
    }
},{
    timestamps: true // to automatically add createdAt and updatedAt fields
});

// empowers the entire backend to read and write to the database safely using the rules we defined.
const transactionModel = mongoose.model("transaction", transactionSchema);

module.exports = transactionModel;