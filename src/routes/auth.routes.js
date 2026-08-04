/**
 * AUTHENTICATION ROUTES
 * Acts as the traffic controller for all authentication-related endpoints.
 * Maps incoming HTTP requests (like /register and /login) to their specific controller logic.
 * Keeps the main server file clean and modular.
 */

// need to create 2 end points for user regist and login

const express = require("express");
const authController = require("../controllers/auth.controller");
const router = express.Router();

/*  POST /api/auth/register */
router.post("/register", authController.userRegisterController);

/*  POST /api/auth/login */
router.post("/login", authController.userLoginController);

/**
 * - POST /api/auth/logout
 */
router.post("/logout", authController.userLogoutController)


module.exports = router;