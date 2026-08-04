/**
 * ACCOUNT ROUTER (The API Gateway)
 * Defines the RESTful API endpoints for user banking account operations.
 * 
 * ARCHITECTURE & SECURITY:
 * 1. Firewall Protection: Injects `authMiddleware` into the request pipeline. This acts 
 *    as a strict gatekeeper, guaranteeing that no unauthenticated web traffic can ever 
 *    reach the controllers or touch the database.
 * 2. Separation of Concerns: This file acts purely as a traffic director (handling the "Where"). 
 *    All actual business logic (the "How") is strictly delegated to the account controllers.
 * 3. Request Injection Dependency: These routes rely on the middleware to securely decode 
 *    the JWT and attach the user profile to `req.user` before handing off the request.
 */

const express = require("express");
const authMiddleware = require("../middleware/auth.middleware"); //store everythin from t file to it as a obj
const accountController = require("../controllers/account.controler");

const router = express.Router();

/**
 * - POST /api/accounts/
 * - Create a new account
 * - Protected route, requires authentication
 */
router.post("/", authMiddleware.authMiddleware, accountController.createAccountController); 


/**
 * - GET /api/accounts/
 * - Get all accounts of the logged-in user
 * - Protected Route
 */
router.get("/", authMiddleware.authMiddleware, accountController.getUserAccountsController)


/**
 * - GET /api/accounts/balance/:accountId
 */
router.get("/balance/:accountId", authMiddleware.authMiddleware, accountController.getAccountBalanceController)



module.exports = router