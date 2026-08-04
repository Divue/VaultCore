# BANKING API - REFERENCE & WORKFLOW

## API ENDPOINT DICTIONARY

| Method | Endpoint | Description | Access Level |
|---|---|---|---|
| **POST** | `/api/auth/register` | Register a new user | Public |
| **POST** | `/api/auth/login` | Authenticate user & receive JWT | Public |
| **POST** | `/api/auth/logout` | Blacklist JWT to securely logout | Private (JWT) |
| **POST** | `/api/accounts/` | Create a new bank vault for the user | Private (JWT) |
| **GET** | `/api/accounts/` | Get all vaults owned by the user | Private (JWT) |
| **GET** | `/api/accounts/balance/:accountId` | Calculate real-time ledger balance | Private (JWT) |
| **POST** | `/api/transactions/` | Peer-to-peer money transfer | Private (JWT) |
| **POST** | `/api/transactions/system/initial-funds` | Inject fiat currency into the system | Admin (System JWT) |

---

## END-TO-END POSTMAN WORKFLOW (TESTING GUIDE)

### CORE CONCEPT: USER vs. ACCOUNT
*   A **"User"** is just an ID card (Login details + JWT Token). It cannot hold money.
*   An **"Account"** is the actual Bank Vault. A User must explicitly create a Vault to hold/send money.

---

### PHASE 1: SYSTEM ADMIN SETUP (THE CENTRAL BANK)
1. **REGISTER ADMIN:** `POST /api/auth/register`
    *   Body: `{ "email": "system@test.com", "password": "...", "name": "SYSTEM" }`
    *   Result: Creates Admin User Profile & returns Admin JWT Token.
    *   *Manual DB Step:* Go into MongoDB Compass and manually change `systemUser: true` for this user. This is the ONLY time this happens.
2. **CREATE ADMIN VAULT:** `POST /api/accounts/`
    *   Headers: `Authorization -> Bearer <Admin_JWT_Token>`
    *   Body: `{}` (Must be an empty valid JSON object)
    *   Result: Middleware reads token & creates a Bank Account linked to the Admin. 
    *   *Note:* Without this step, the Central Bank has no vault to send money from!

---

### PHASE 2: NEW CUSTOMER SETUP (JOHN)
1. **REGISTER CUSTOMER:** `POST /api/auth/register`
    *   Body: `{ "email": "john@doe.com", "password": "...", "name": "John Doe" }`
    *   Result: Creates standard User Profile & returns John's JWT Token.
2. **CREATE CUSTOMER VAULT:** `POST /api/accounts/`
    *   Headers: `Authorization -> Bearer <Johns_JWT_Token>`
    *   Body: `{}` 
    *   Result: Creates a Bank Account for John. 
    *   *CRITICAL:* Copy the `_id` of this Account object from the response. This is **John's Account Number**.

---

### PHASE 3: THE INITIAL FUNDS TRANSFER
1. **MINT & SEND MONEY:** `POST /api/transactions/system/initial-funds`
    *   Headers: `Authorization -> Bearer <Admin_JWT_Token>` (Admin must authorize minting)
    *   Body: 
        ```json
        {
          "toAccount": "<Johns_Account_Number>",
          "amount": 10000,
          "idempotencyKey": "uuid-string-1"
        }
        ```
    *   *Behind the Scenes:* The Bouncer (`authSystemUserMiddleware`) verifies the Admin Token. `mongoose.startSession()` opens a safety bubble. Ledger writes DEBIT to Admin vault, CREDIT to John's vault. `session.commitTransaction()` saves it. Returns 201.

---

### PHASE 4: VERIFY JOHN's BALANCE
1. **CHECK BALANCE:** `GET /api/accounts/balance/<Johns_Account_Number>`
    *   Headers: `Authorization -> Bearer <Johns_JWT_Token>`
    *   Result: Triggers the Ledger calculation. John should now have 10,000.

---

### PHASE 5: PEER-TO-PEER TRANSFER (JOHN TO JANE)
1. **SETUP JANE:** Repeat Phase 2 to create a user named Jane and open a vault for her. Copy **Jane's Account Number**.
2. **SEND MONEY:** `POST /api/transactions/`
    *   Headers: `Authorization -> Bearer <Johns_JWT_Token>` (John is authorizing the send)
    *   Body: 
        ```json
        {
          "fromAccount": "<Johns_Account_Number>",
          "toAccount": "<Janes_Account_Number>",
          "amount": 1500,
          "idempotencyKey": "uuid-string-2"
        }
        ```
    *   Result: Standard 10-step ACID transaction executes. John's balance drops to 8,500, Jane's rises to 1,500.

---

### PHASE 6: SECURE LOGOUT
1. **LOGOUT:** `POST /api/auth/logout`
    *   Headers: `Authorization -> Bearer <Johns_JWT_Token>`
    *   Result: Token is added to the Blacklist database with a 3-day TTL garbage collection timer. If John tries to use this exact token again to check his balance, the API will reject it with a 401 Unauthorized.