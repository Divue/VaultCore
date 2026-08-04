/**
 * USER MODEL (The Identity & Security Vault)
 * Defines the database schema for bank users, enforcing strict validation and data integrity.
 * 
 * ARCHITECTURE & SECURITY:
 * 1. Auto-Hashing: Uses Mongoose `pre('save')` middleware to automatically salt and hash 
 *    passwords before they ever touch the database.
 * 2. Data Leak Prevention: Uses `select: false` on sensitive fields (like passwords and internal flags)
 *    so they are never accidentally sent to the frontend in API responses.
 * 3. Double-Entry Core: Includes an immutable `systemUser` flag to represent the "Central Bank", 
 *    allowing money to be legally minted or moved without violating double-entry accounting rules.
 */
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema({
    email: {
        type: String,
        required: [true, "Email is required"],
        trim: true,
        lowercase: true,
        // to check and validate email format use match
        match: [/^\S+@\S+\.\S+$/, 'Invalid email address'],
        unique: [true, "Email already exists"]
    },
    name:{
        type: String,
        required: [true, "Name is required for creating an acc"],
    },
    password:{
        type: String,
        required: [true, "Password is required for creating an acc"],
        minlength: [6, "Password must be at least 6 characters long"],
        select: false // when fetched user data (like to display their profile), 
                      // the database won't accidentally send the hashed password to the frontend. This prevents massive security leaks.
    },
    // THE CENTRAL BANK / VAULT
    // Used to solve the double-entry paradox: money must come from somewhere.
    // We use this account to debit initial funds and credit new users.
    // only from t database we can create system user, not from frontend
    systemUser:{
        type: Boolean,
        default: false, // ensures 99% of accounts are regular users
        immutable: true, // SECURITY: prevents hackers from updating their profile to become a system user
        select: false // SECURITY: hides this internal flag from public API responses
    }
}, {
    // to store user created and updated time automatically in the database
    timestamps: true // to automatically add createdAt and updatedAt fields
}) 

// before saving userdate to db , this func runs
// for hashin we use bcryptjs library
// pre converts pass in hash nd save it into db
userSchema.pre("save", async function(){

    // check if password is modified or not
    // If a user updates their name or email later, Mongoose will trigger this save hook again. 
    // If this check wasn't here, it would re-hash the already hashed password, completely locking the user out of their account.
    if(!this.isModified("password")){
        return ;
    }

    // hash the password with salt of 10
    const hash = await bcrypt.hash(this.password, 10);
    this.password = hash;
    return ;
})

// compare user pass form the pass saved in db   bcrypt.compare return true or false
userSchema.methods.comparePassword = async function(password){
    console.log(password, this.password)
    return await bcrypt.compare(password, this.password);
}

const userModel = mongoose.model("User", userSchema);

module.exports = userModel;