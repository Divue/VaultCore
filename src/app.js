/**
 * EXPRESS APP SETUP
 * Initializes the Express application and injects global middleware (JSON parsing, cookies).
 * Acts as the central hub where all modular routes (like /api/auth) are mounted.
 * Crucially, it configures the app without actually starting the server, which makes automated testing much easier.
 */

// to create server instance and config server (middleware and api)
// server starts in server.js file
// config server - middleware that we r using and api routes


const express = require("express");
const cookieParser = require("cookie-parser");

const app = express();

app.use(express.json()); // to parse incoming JSON requests
app.use(cookieParser()); // to parse cookies from incoming requests


/** 
 * - Routes required
    * This section mounts all modular route handlers to their respective base paths.
 */
const authRoutes = require("./routes/auth.routes");
const accountRoutes = require("./routes/account.routes");
const transactionRoutes = require("./routes/transaction.routes");

/**
 * - Use Routes
 * This section tells the Express app to use the imported route handlers for specific base paths.
 * For example, all requests starting with /api/auth will be handled by authRoutes.
 */

app.get("/", (req,res)=>{
   res.send("Ledger service is up and running")
})

app.use("/api/auth", authRoutes);
app.use("/api/accounts", accountRoutes);
app.use("/api/transactions", transactionRoutes);

// export app to require and run it on server.js
module.exports = app;