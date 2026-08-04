/**
 * AUTHENTICATION CONTROLLER
 * Handles user registration, login, and session management.
 * Interacts with the User model to validate/create users and generates JWTs for stateless authentication.
 * Delivers tokens via cookies for secure client-side storage.
 */

const userModel = require("../models/user.model"); 
const jwt = require("jsonwebtoken");
const emailService = require("../services/email.service");
const tokenBlackListModel = require("../models/blackList.model");

/**  
 * - user register controller
 * This controller handles the registration of new users. It receives user data from the request body, validates it, and creates a new user in the database.
 * If the registration is successful, it responds with a success message and the created user's information (excluding the password).
 * If there are validation errors or if the email already exists, it responds with appropriate error messages.
 * - POST /api/auth/register  -- api for this controller
*/
async function userRegisterController(req, res){

    const { email, name, password } = req.body;

    // check if email already exists in the database
     const isEmailExists = await userModel.findOne({ email });
    if(isEmailExists){
        return res.status(422).json({ 
            message: "User already exists with emai", 
            status: "error" });
    }

    // if user not exists, create new user
    const newUser = await userModel.create({ email, name, password });
    
    // creating token
    const token = jwt.sign(
        { userId: newUser._id },    // payload (why not taken email? because email can be changed by user, but userId is unique and cannot be changed)
        process.env.JWT_SECRET, 
        { expiresIn: "8d" }
    );

    // to store token in cookie we need cookie parser
    res.cookie("token", token,)
    await emailService.sendRegistrationEmail(newUser.email, newUser.name); // send registration email to user

    res.status(201).json({
        user:{
            _id: newUser._id,
            email: newUser.email,
            name: newUser.name,
        }, token
    })


}


/**
 * - user login controller
 * This controller handles user login. It receives the user's email and password from the request body, validates them, and checks if the user exists in the database.
 * If the user exists and the password matches, it generates a JWT token and sends it back to the client in a cookie.
 * If the user does not exist or the password is incorrect, it responds with appropriate error messages.
 * - POST /api/auth/login  -- api for this controller
*/
async function userLoginController(req, res){

    const { email, password } = req.body;

    // check if user exists in db
    // We explicitly use .select("+password") because we set select: false in the user schema for security.
    const user = await userModel.findOne({ email }).select("+password"); // select password field explicitly because we set select: false in the schema
    if(!user){
        return res.status(401).json({
            message: "Email or password is incorrect",
            status: "error"
        })
    }
    // Validate password using the custom instance method from user.model.js
    const isValidPassword = await user.comparePassword(password);
    if(!isValidPassword){
        return res.status(401).json({
            message: "Email or password is incorrect",
            status: "error"
        })
    }

    // if pass valid then generate a fresh jwt token
    const token = jwt.sign(
        { userId: user._id },    // payload (why not taken email? because email can be changed by user, but userId is unique and cannot be changed)
        process.env.JWT_SECRET, 
        { expiresIn: "8d" }
    );
    res.cookie("token", token,)
    
    await emailService.sendLoginEmail(user.email, user.name); // send login email to user

    res.status(200).json({
        user:{
            _id: user._id,
            email: user.email,
            name: user.name,
        }, token
    })
}

/**
 * - User Logout Controller
 * - POST /api/auth/logout
 */
async function userLogoutController(req, res) {
    const token = req.cookies.token || req.headers.authorization?.split(" ")[ 1 ];

    if (!token) {
        return res.status(200).json({
            message: "User logged out successfully"
        });
    }

    try {
        // Attempt to blacklist the token
        await tokenBlackListModel.create({ token: token });
    } catch (error) {
        // If the error is because the token is ALREADY in the blacklist (Duplicate Key Error),
        // we completely ignore it. The goal of invalidating the token is already achieved!
        console.log("Token was already blacklisted. Proceeding to clear cookies.");
    }

    // Always clear the cookie so the browser deletes it
    res.clearCookie("token");

    return res.status(200).json({ 
        message: "User logged out successfully" 
    });
}


module.exports = {
    userRegisterController,
    userLoginController,
    userLogoutController
}