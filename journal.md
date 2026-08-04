# Bank Transaction App - Dev Journal

## Project Overview
Building a backend banking system from scratch using Node.js, Express, and MongoDB. Keeping notes here so I actually understand what I'm writing and don't blank out during placement interviews.

---

## Date: July 25, 2026
**Section:** User Schema & Password Security
**Files Worked On:** `user.model.js`

### What I did today:
*   Spent time setting up the Mongoose schema for users. Added email, name, and password fields with strict validations (like regex for email formatting and min length for passwords).
*   Figured out how `bcryptjs` works. Instead of hashing passwords manually inside the controller every time, I added a `pre("save")` hook so Mongoose does it automatically right before hitting the database.
*   Added an `isModified("password")` check inside the hook. *Note to self:* If I forget this, updating a user's name later will re-hash an already hashed password and lock them out completely. Good save.
*   Hid the password field in queries using `select: false` so I don't accidentally leak password hashes to the frontend when fetching user profiles.
*   Attached a custom `comparePassword` method to the schema so I can easily verify logins later.

---

## Date: July 26, 2026
**Section:** Server Setup, Routing & Registration API
**Files Worked On:** `db.js`, `app.js`, `server.js`, `auth.routes.js`, `auth.controller.js`

### What I did today:
*   Structured the project properly instead of dumping everything into one file. Split the database connection (`db.js`), Express middleware (`app.js`), and server startup (`server.js`) into separate files.
*   *Why we did this:* Learned that keeping `app.listen()` out of `app.js` stops automated testing tools from crashing with port conflicts later. Also added `process.exit(1)` in the DB connection so the app just crashes immediately if MongoDB fails, rather than running half-broken.
*   Built the `POST /api/auth/register` route. It checks if the email already exists, creates the user, and hands back a JWT token stored safely in an HTTP cookie.
*   Decided to use `userId` inside the JWT payload instead of the email. If a user changes their email later, their session won't break. 

---

## Date: July 27, 2026
**Section:** Login API & Auth Flow
**Files Worked On:** `auth.controller.js`, `auth.routes.js`

### What I did today:
*   Built out the `POST /api/auth/login` endpoint. 
*   Got stuck for a minute because `userModel.findOne()` wasn't returning the password. Remembered we set `select: false` earlier! Had to explicitly chain `.select("+password")` to grab it for verification.
*   Used the `comparePassword` method we built in the user model to check the typed password against the hashed one in DB.
*   Made sure the login error message is generic ("Email or password is incorrect") for both wrong emails and wrong passwords. Don't want to give hackers a hint about which emails are registered in the system.


---

## Date: July 28, 2026
**Section:** Email Notifications & Third-Party Services
**Files Worked On:** `services/email.service.js`, `auth.controller.js`

### What I did today:
*   Set up `nodemailer` to automate transactional emails. I built it to shoot a welcome email when a user registers, and also added a security alert email (`sendLoginEmail`) that fires every time someone logs into their account.
*   Followed the official Nodemailer GitHub repo guide to set up the OAuth2 transporter. Needed 4 specific things for the `.env` file to make it work securely: `EMAIL_USER`, `CLIENT_ID`, `CLIENT_SECRET`, and `REFRESH_TOKEN`. This is way safer than using a basic Gmail app password.
*   **Architectural Rule Established:** Created a dedicated `services/` folder. From now on, any 3rd party integration goes in here. This keeps the main controllers super clean. My `auth.controller.js` doesn't need to know *how* the email is sent; it just calls `sendRegistrationEmail()` or `sendLoginEmail()` at the end of the route and moves on.

---

## Date: July 29, 2026
**Section:** Account Models & Ledger Architecture
**Files Worked On:** `account.model.js`

### What I did today:
*   Created the core `Account` schema. Set up a one-to-many relationship using a Mongoose `ObjectId` reference, meaning a single user can have multiple accounts (like a checking and a savings account) tied to their one unique `userId`. Added strict ENUMs for account statuses (ACTIVE, FROZEN, CLOSED).
*   **Major Architecture Choice:** I deliberately left the `balance` field completely out of the schema. Learned that storing a static balance in a database is a huge anti-pattern in fintech because it causes race conditions if two transactions happen at the exact same millisecond. Instead, the balance will be calculated dynamically from a future append-only transaction ledger.
*   **Performance Tweak:** Added a compound index on `{ user: 1, status: 1 }`. Since fetching a user's active accounts will be one of the most common queries in this app, this index prevents MongoDB from doing a full collection scan, making reads exponentially faster.

---

## Date: July 30, 2026
**Section:** Authentication Middleware & Account Creation
**Files Worked On:** `middleware/auth.middleware.js`, `account.controller.js`, `account.routes.js`

### What I did today:
*   Built the `POST /api/accounts/` endpoint so users can actually open a bank account. But before letting the controller create an account, I had to ensure the request was coming from a securely logged-in user.
*   **The Gatekeeper (Middleware):** Created my first custom middleware (`auth.middleware.js`). It uses a dual-extraction strategy to look for the JWT either inside the browser's HTTP-only cookies *or* the Authorization header (for Postman testing). If the token is missing or tampered with, it instantly kicks back a `401 Unauthorized` error without ever touching the database.
*   **Architectural Rule Established (Request Injection):** Inside the middleware, I decoded the token, fetched the user profile from the DB, and attached it directly to `req.user`. This is a huge decoupling trick. Now, my `account.controller.js` doesn't have to parse tokens or look up users—it just blindly trusts that `req.user` exists and safely links the new account to `req.user._id`.

---

## Date: July 31, 2026
**Section:** Transaction & Ledger Models (Double-Entry Accounting)
**Files Worked On:** `transaction.model.js`, `ledger.model.js`

### What I did today:
*   Built the core data models for moving money. Instead of just updating a balance, a transfer uses two models: a **Transaction** (the intent) and a **Ledger** (the actual movement of money).
*   **The Idempotency Key:** Added a unique `idempotencyKey` field to the Transaction model. This is a massive safety net. If a user has a network glitch and accidentally clicks "Pay" twice, the database sees the same key and rejects the second request. It guarantees a user never gets double-charged for the same transaction.
*   **Double-Entry System:** Designed the Ledger model to record two entries for every one transaction. If User A sends ₹100 to User B, the ledger records a DEBIT of ₹100 for User A, and a CREDIT of ₹100 for User B.
*   *Note to self:* This officially finalizes the "no hardcoded balance" rule. To find out a user's balance, the system will just fetch all their ledger entries and add them up. 

---

## Date: August 1, 2026
**Section:** The Banking Engine & ACID Compliance
**Files Worked On:** `transaction.controller.js`, `transaction.routes.js`

### What I did today:
*   Wrote the main business logic for the money transfer. Structured it as a strict 10-step flow so the code is predictable and easy to debug.
*   The transaction lifecycle goes like this: Create Transaction (PENDING) -> Create Sender Ledger (DEBIT) -> Create Receiver Ledger (CREDIT) -> Update Transaction (COMPLETED).
*   **MongoDB Sessions (Rollbacks):** This was the hardest but most important part. I wrapped the database writes in a MongoDB Session using a `try/catch` block. If *even one step fails* (e.g., the server crashes after the debit but before the credit), the `catch` block triggers `session.abortTransaction()`. This instantly rolls back all changes so no money is ever lost in limbo.
*   **Separation of Concerns:** Kept the `emailService.sendTransactionEmail()` function completely outside of the database `try/catch` block. This guarantees the user only gets a "Transfer Successful" email if the database commit was 100% finalized.

---

## Date: August 2, 2026
**Section:** Central Bank Setup, RBAC & Postman Debugging
**Files Worked On:** `user.model.js`, `auth.middleware.js`, `transaction.controller.js`

### What I did today:
*   **Solving the Double-Entry Paradox:** In a real ledger system, money can't just appear out of thin air. To seed initial funds into the system, I created the concept of a "Central Bank". I added an immutable `systemUser` boolean flag to the User model (defaults to false, and can only be set manually in the database for security). 
*   **Role-Based Access Control (RBAC):** Built a specialized `authSystemUserMiddleware` for admin routes. 
    *   *Gotcha moment:* Because I originally set `select: false` on the `systemUser` field to hide it from the public API, the middleware kept kicking me out. I had to explicitly query `.select("+systemUser")` in the middleware so it could verify the admin role.
*   **Token Revocation:** Added a Token Blacklist check in the middleware. Even if a JWT is mathematically valid, if it exists in the blacklist (e.g., the user logged out), the middleware will instantly reject it.
*   **The Identity vs. Vault Abstraction:** Spent an hour debugging a "System user account not found" error in Postman. I realized that a *User Profile* is just an ID card, but a *Bank Account* is the actual vault. Even the System Admin must hit the `POST /api/accounts/` endpoint to open a vault before they can mint or send money. You can't debit money directly from a User ID!
*   **Postman & Express Debugging:** Learned that Express's `body-parser` will completely crash the server (`SyntaxError`) if you leave malformed text in Postman's Body tab. For a POST request that only relies on the Authorization Header (like opening an account), the body must be a perfectly empty JSON object: `{}`.
*   **UUID Idempotency:** Confirmed the client must send a unique `idempotencyKey` generated via a UUID generator for the initial funding transaction to ensure the system admin doesn't accidentally double-fund a user.


---

## Date: August 3, 2026
**Section:** Account Retrieval, Balance Calculation & End-to-End Transfers
**Files Worked On:** `account.controller.js`, `account.routes.js`, `transaction.controller.js`

### What I did today:
*   **Get All Accounts API:** Built the `GET /api/accounts/` endpoint. Because of the Request Injection I set up in the middleware (`req.user`), this controller was super clean to write. I just queried the database for all accounts matching `req.user._id`. The compound index I added earlier (`{ user: 1, status: 1 }`) makes this query lightning fast.
*   **Dynamic Balance API:** Built the `GET /api/accounts/balance/:accountId` endpoint. This is where the Event Sourcing architecture pays off. Instead of just reading a static `balance` field (which causes race conditions), this controller triggers the ledger aggregation to sum up all historical Credits and Debits for the specific account in real-time.
*   **End-to-End P2P Transaction:** Successfully tested the complete flow of transferring funds from Account A to Account B. Verified that the MongoDB Session correctly executes both the DEBIT and CREDIT ledger entries, and completely updates the transaction status from PENDING to COMPLETED.
*   **Idempotency & Double-Spend Testing:** I intentionally hammered the transaction API in Postman with the exact same `idempotencyKey` (a unique UUID) multiple times in a row. 
    *   *The Result:* The first request successfully moved the money (201 Created). The second request was intercepted by the database, saw the key already existed, and safely returned a `200 OK` ("Transaction already processed") without moving a single extra rupee. My double-spend protection is officially bulletproof.

