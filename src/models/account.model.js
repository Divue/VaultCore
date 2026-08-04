/**
 * ACCOUNT MODEL
 * Represents a user's financial account structure in the database.
 * 
 * ARCHITECTURE & PERFORMANCE:
 * 1. Event Sourcing (No static balance): Deliberately omits a hardcoded `balance` field. 
 *    In real banking systems, balances are never directly updated (which is vulnerable to race conditions). 
 *    Instead, balances are calculated dynamically from an append-only Ledger of transactions.
 * 2. Compound Indexing: Uses `index({ user: 1, status: 1 })` to drastically speed up database 
 *    read operations when querying for a specific user's active accounts.
 * 3. Data Integrity: Enforces strict ENUMs for account status to prevent invalid states.
 */

const mongoose = require("mongoose");
const ledgerModel = require("./ledger.model");


const accountSchema = new mongoose.Schema({
    user:{
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: [true,"Account must be accosiated with a user"],
        index: true // to make it faster to search for accounts by user ID
    },
    status:{
        type: String,
        enum:{
            values: [ "ACTIVE", "FROZEN", "CLOSED" ],
            message: "Status must be either ACTIVE, FROZEN, or CLOSED"
        },
        default: "ACTIVE"
    },
    currency:{
        type: String,
        required: [true, "Currency is required for creating an account"],
        default: "INR"
    },
    // in bankin system we never hard code balance directly, can store in cache
    // but never in database, tahts why we use ledger
    
}, {
    timestamps: true // to automatically add createdAt and updatedAt fields
})

// compount index as we are using 2 index for faster queruies
accountSchema.index({ user: 1, status: 1 }); // Create an index on the user and status fields for faster queries



// LEDGER IS T SINGLE SOURCE OF TRUTH FOR BALANCE, SO WE DONT STORE BALANCE IN ACCOUNT MODEL
/**
 * INSTANCE METHOD: getBalance
 * Attaches a custom function to every individual Account document.
 * This calculates the real-time balance by looking at the transaction history 
 * (Event Sourcing) instead of relying on a static, easily corruptible balance field.
 */
accountSchema.methods.getBalance = async function() {
    
    // Use MongoDB's aggregation pipeline on the Ledger (transactions) collection
    const balanceData = await ledgerModel.aggregate([
        
        // STAGE 1: $match
        // Filter the entire ledger collection to only grab transactions 
        // that belong to THIS specific account (this._id)
        { $match: { account: this._id } },
        
        // (now grouping the data and summing the amounts)
        {
            $group:{
                _id: null,
                totalDebit:{
                    $sum:{
                        $cond:[
                            {$eq:["$type", "DEBIT"]},
                            "$amount",
                            0
                        ]
                    }
                },
                totalCredit:{
                    $sum:{
                        $cond:[
                            {$eq:["$type", "CREDIT"]},
                            "$amount",
                            0
                        ]
                    }
                }
            }
        },
        {
            $project:{
                _id: 0,
                balance:{ $subtract:["$totalCredit", "$totalDebit"]}
            }
        }
    ])

    // If no transactions exist, return a balance of 0
    if (balanceData.length === 0) {
        return 0;
    }

    // Return the calculated balance
    return balanceData[0].balance;
}


const accountModel = mongoose.model("Account", accountSchema);

module.exports = accountModel;