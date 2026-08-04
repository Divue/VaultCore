# Bank Transaction Backend

A secure backend banking API built with Node.js, Express, MongoDB, and Mongoose. The project models a simplified but realistic banking system with user authentication, account management, double-entry ledger accounting, idempotent money transfers, and role-based access control for a central bank/admin flow.

This project is designed to be interview-friendly: it demonstrates strong backend architecture, security awareness, transactional consistency, and practical fintech-style design decisions.

## What this project does

The API supports:

- User registration and login with JWT-based authentication
- Secure logout with JWT token blacklisting
- Bank account creation for authenticated users
- Real-time balance calculation from an append-only ledger instead of a mutable balance field
- Peer-to-peer money transfers with idempotency protection
- System/admin funding flow for initial liquidity injection
- Email notifications for registration, login, and transaction events

## Core architecture

The system is built around three main concepts:

1. Identity layer
   - Users are modeled separately from financial accounts.
   - A user is an identity/profile, while an account is the actual financial vault.

2. Financial ledger layer
   - Balances are calculated dynamically from ledger entries.
   - This avoids the race-condition problems of storing a mutable balance directly in the database.

3. Transaction safety layer
   - Financial transfers are wrapped in MongoDB transactions.
   - If any step fails, the transaction is rolled back to preserve consistency.

## Tech stack

- Node.js
- Express.js
- MongoDB + Mongoose
- JSON Web Tokens (JWT)
- bcryptjs for password hashing
- cookie-parser for cookie-based auth
- nodemailer for transactional emails
- dotenv for environment management

## Project structure

```text
bank_transaction/
├── server.js
├── src/
│   ├── app.js
│   ├── config/
│   │   └── db.js
│   ├── controllers/
│   │   ├── account.controler.js
│   │   ├── auth.controller.js
│   │   └── transaction.controller.js
│   ├── middleware/
│   │   └── auth.middleware.js
│   ├── models/
│   │   ├── account.model.js
│   │   ├── blackList.model.js
│   │   ├── ledger.model.js
│   │   ├── transaction.model.js
│   │   └── user.model.js
│   ├── routes/
│   │   ├── account.routes.js
│   │   ├── auth.routes.js
│   │   └── transaction.routes.js
│   └── services/
│       └── email.service.js
├── package.json
├── api.md
├── interview.md
├── journal.md
├── projectexplanation.md
└── .env
```

## Prerequisites

Before running the project, make sure you have:

- Node.js installed
- MongoDB running locally or a MongoDB Atlas cluster available
- A Gmail account or SMTP service for email sending (configured via OAuth2)

## Environment variables

Create a `.env` file in the project root with the following variables:

```env
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
CLIENT_ID=your_google_oauth_client_id
CLIENT_SECRET=your_google_oauth_client_secret
REFRESH_TOKEN=your_google_oauth_refresh_token
EMAIL_USER=your_email_address
```

Note:
- The email service uses Gmail OAuth2 credentials.
- The project expects these variables to be available before startup.

## Installation

```bash
npm install
```

## Running the server

Development mode:

```bash
npm run dev
```

Production mode:

```bash
npm start
```

The server runs on port 3000 by default.

## API overview

### Authentication

- POST `/api/auth/register` — Register a new user
- POST `/api/auth/login` — Login and receive a JWT token
- POST `/api/auth/logout` — Logout and blacklist the current token

### Accounts

- POST `/api/accounts/` — Create a new account for the authenticated user
- GET `/api/accounts/` — Get all accounts belonging to the authenticated user
- GET `/api/accounts/balance/:accountId` — Get the balance for a specific account

### Transactions

- POST `/api/transactions/` — Transfer money from one account to another
- POST `/api/transactions/system/initial-funds` — Inject initial funds from the system/admin vault

## Example workflow

1. Register a user
2. Login to receive a JWT
3. Create an account for the authenticated user
4. Create another user/account
5. Transfer funds between accounts
6. Check balances through the ledger-based balance route

## Important implementation notes

- The system uses a separate `User` model and `Account` model to distinguish identity from financial ownership.
- Balance is not stored as a static field on the account document; it is computed from ledger records.
- Transactions are protected with an `idempotencyKey` to prevent duplicate processing.
- The system uses MongoDB sessions so a transfer is atomic: either both sides of the transfer succeed, or neither does.
- The admin/system funding route requires a user flagged as `systemUser` in the database.

## Security highlights

- Passwords are hashed with `bcryptjs` before saving
- Sensitive fields such as password and system-user flags are hidden by default from queries
- JWTs can be revoked by storing them in a blacklist collection
- Account balance lookup is protected by ownership checks to prevent access to other users' accounts


## Future improvements

Possible next steps for this project:

- Add unit and integration tests
- Introduce request validation middleware
- Add refresh-token support
- Add pagination and filtering for account/transaction history
- Improve error handling and standardized API responses
- Move email notifications to a queue-based background worker
