/**
 * AUTHENTICATION MIDDLEWARE (The Gatekeepers)
 * Intercepts incoming requests to protected API routes to verify user identity and roles.
 * 
 * ARCHITECTURE & SECURITY:
 * 1. Dual-Extraction Strategy: Safely looks for the JWT in either HTTP-only cookies or the 
 *    Authorization header, supporting both web browsers and mobile apps/Postman.
 * 2. Request Injection: Decodes the JWT, fetches the secure user profile, and attaches it 
 *    directly to `req.user` so downstream controllers don't have to repeat this work.
 * 3. Role-Based Access Control (RBAC): Differentiates between regular customers and the 
 *    Central "System User" for highly restricted banking routes.
 * 4. Token Revocation: Checks a Token Blacklist to ensure users who logged out or were 
 *    banned can no longer use their old, unexpired tokens.
 */

const userModel = require("../models/user.model")
const jwt = require("jsonwebtoken")
const tokenBlackListModel = require("../models/blackList.model")

/**
 * MIDDLEWARE 1: Regular User Authentication
 * Use this for standard protected routes (like checking balance, creating a transfer).
 * It verifies the token is mathematically valid, not blacklisted, and the user exists.
 */
async function authMiddleware(req, res, next) {

    // Extract token from cookies (web browsers) or Authorization header (Postman/mobile apps)
    const token = req.cookies.token || req.headers.authorization?.split(" ")[ 1 ]

    if (!token) {
        return res.status(401).json({
            message: "Unauthorized access, token is missing"
        })
    }

    // Token Revocation Check (Did the user log out?)
    // Even if the JWT is mathematically valid, if it's in the blacklist, reject it.
    const isBlacklisted = await tokenBlackListModel.findOne({ token })

    if (isBlacklisted) {
        return res.status(401).json({
            message: "Unauthorized access, token is invalid"
        })
    }
    
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET)

        // Fetch user and inject into the request pipeline for downstream controllers
        const user = await userModel.findById(decoded.userId)
        req.user = user
        return next()
    } catch (err) {
        return res.status(401).json({
            message: "Unauthorized access, token is invalid"
        })
    }
}

/**
 * MIDDLEWARE 2: System User (Admin) Authentication
 * Use this ONLY for highly restricted routes (like injecting initial funding).
 * It introduces Role Verification on top of standard authentication.
 */
async function authSystemUserMiddleware(req, res, next) {

    // Extract token from cookies (web browsers) or Authorization header (Postman/mobile apps)
    const token = req.cookies.token || req.headers.authorization?.split(" ")[ 1 ]

    if (!token) {
        return res.status(401).json({
            message: "Unauthorized access, token is missing"
        })
    }
    // Token Revocation Check (Did the admin log out?)
    // Even if the JWT is mathematically valid, if it's in the blacklist, reject it.
    const isBlacklisted = await tokenBlackListModel.findOne({ token })

    if (isBlacklisted) {
        return res.status(401).json({
            message: "Unauthorized access, token is invalid"
        })
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET)

        // Role Verification: We MUST use .select("+systemUser") because it is hidden by default in the Schema
        const user = await userModel.findById(decoded.userId).select("+systemUser")
        // Enforce RBAC (Role-Based Access Control)
        if (!user.systemUser) {
            return res.status(403).json({
                message: "Forbidden access, not a system user"
            })
        }
        req.user = user
        return next()
    }
    catch (err) {
        return res.status(401).json({
            message: "Unauthorized access, token is invalid"
        })
    }
}

module.exports = {
    authMiddleware,
    authSystemUserMiddleware
}