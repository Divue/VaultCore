/**
 * DATABASE CONFIGURATION
 * Establishes the connection to the MongoDB cluster.
 * Fails fast (process.exit(1)) if the database connection drops, preventing the server from running in a broken state.
 * Kept in a separate file to keep the main server logic clean and modular.
 */

// creating a connection to the database using mongoose
// dotenv is required in server.js to use the mongo_uri in db.js


const mongoose = require("mongoose");

function connectDB() {
    
  mongoose
    .connect(process.env.MONGO_URI)
    .then(() => {
      console.log("MongoDB connected successfully");
    })
    .catch((err) => {
      console.error("MongoDB connection error:", err);
      process.exit(1); // Exit the process with an error code
    });
}

module.exports = connectDB;