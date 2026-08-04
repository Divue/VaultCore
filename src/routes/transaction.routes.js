/**
 * TRANSACTION ROUTES
 * This file is the central traffic director for all money transfer operations.
 * It maps incoming HTTP requests (like sending money or system funding) to the correct controller logic.
 * 
 * ARCHITECTURE & SECURITY:
 * 1. Route Protection: Every transaction route is strictly shielded by middleware. 
 *    No unauthenticated traffic can ever reach the core transaction logic.
 * 2. Role-Based Access Control (RBAC): Implements isolated middleware (`authSystemUserMiddleware`) 
 *    specifically for the '/system/initial-funds' route. This guarantees that only the securely flagged 
 *    "System User" (the central bank) can trigger the creation of new initial funds, preventing regular 
 *    users from minting money.
 * 3. Separation of Concerns: This file does no actual database work or calculation. It simply 
 *    acts as a firewall and bridge, connecting the HTTP request to the correct Controller.
 */

const { Router } = require('express');
const authMiddleware = require('../middleware/auth.middleware');
const transactionController = require('../controllers/transaction.controller');

const transactionRoutes = Router();

/**
 * - POST /api/transactions/
 * - Create a new user-to-user transaction
 * - Protected route, requires standard authentication
 */
transactionRoutes.post("/", authMiddleware.authMiddleware, transactionController.createTransaction);


/**
 * - POST /api/transactions/system/initial-funds
 * - Transfer initial funds from the System Vault to a new user
 * - Strictly protected route, requires System User authentication
 */
transactionRoutes.post("/system/initial-funds", authMiddleware.authSystemUserMiddleware, transactionController.createInitialFundsTransaction)

module.exports = transactionRoutes;