/**
 * TOKEN BLACKLIST MODEL (Security & Session Management)
 * Handles the revocation of stateless JWTs to enable secure logouts.
 * 
 * ARCHITECTURE & SECURITY STANDARDS:
 * 1. Token Revocation (Stateless Invalidation): Since JWTs cannot be destroyed remotely, 
 *    we save revoked tokens here. The auth middleware intercepts requests and checks 
 *    this list, neutralizing tokens even if they haven't mathematically expired.
 * 2. Automated Garbage Collection (TTL Index): A database can get bloated if it stores 
 *    every logged-out token forever. The `expireAfterSeconds` index automatically 
 *    deletes documents from MongoDB after 3 days, keeping the database highly optimized.
 */

const mongoose = require("mongoose");

const tokenBlacklistSchema = new mongoose.Schema({
    token: {
        type: String,
        required: [ true, "Token is required to blacklist" ],
        unique: [ true, "Token is already blacklisted" ]
    }
}, {
    timestamps: true // Automatically adds createdAt and updatedAt fields
});

// TTL (Time-To-Live) Index
// Tells MongoDB to automatically delete this document 3 days (259,200 seconds) 
// after the 'createdAt' timestamp. 
tokenBlacklistSchema.index({ createdAt: 1 }, {
    expireAfterSeconds: 60 * 60 * 24 * 3 // 3 days
});

const tokenBlackListModel = mongoose.model("tokenBlackList", tokenBlacklistSchema);

module.exports = tokenBlackListModel;