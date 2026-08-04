/**
 * SERVER ENTRY POINT
 * The primary execution file that boots up the entire backend.
 * Injects environment variables via dotenv, triggers the database connection, and starts the Express server listening on the designated port.
 */

require ("dotenv").config(); // without this we cant use mongo_uri in db.js

// import app from app.js to run server
const app = require("./src/app");
const connectDB = require("./src/config/db");

// connect to the database
connectDB();

app.listen(3000, () => {
  console.log("Server is running on port 3000");
});