# Feature Specification: Simulated Banking Starter App

**Branch**: `001-simulated-banking-app`  
**Created**: 2026-12-03  
**Status**: Implemented  
**Author**: Zerovity Spec-Driven Development  
**Stack**: Node.js 26.13.0, React 19.3.1, Vite 8.4.1, Express 5.3.0, better-sqlite3 13.2.0, Vitest 5.1.2, Playwright 1.65.2

---

## 1. Problem Statement

Create a polished, responsive starter web app that demonstrates account registration and login, a simulated account balance, adding demo funds, and transferring demo funds between app users. It should provide a clear, trustworthy-feeling banking-style experience while making it unmistakable that all money and transactions are fictional. The app must not connect to banks, payment providers, or real financial rails.

## 2. User Scenarios & Acceptance Criteria

### Story 1 — Create an account and sign in (Priority: P1)

A new user can register with an email and password, then sign in and reach their own account dashboard. Returning users can sign in and sign out.

**Why P1**: Authentication and account isolation are prerequisites for private balances and transfers.

**Independent Test**: Register two users, sign in as each, and confirm neither can access the other's account data.

**Acceptance Scenarios**:
1. **Given** a valid unused email and a 12–128 character password, **When** the user registers, **Then** an account is created and the user is signed in.
2. **Given** an existing account and valid credentials, **When** the user signs in, **Then** the user's dashboard is shown.
3. **Given** invalid credentials, **When** the user signs in, **Then** a useful error is shown without revealing whether the email exists.
4. **Given** an authenticated user, **When** they sign out, **Then** the session is invalidated and protected data is no longer available.

---

### Story 2 — View a personal account dashboard (Priority: P1)

An authenticated user can see their simulated balance, recent activity, and clear navigation to add demo funds or transfer funds.

**Why P1**: The dashboard is the primary entry point and makes the account state understandable.

**Independent Test**: Sign in and verify the balance, empty state or recent transactions, and responsive navigation.

**Acceptance Scenarios**:
1. **Given** an authenticated user with no activity, **When** they open the dashboard, **Then** they see their balance and a helpful empty state.
2. **Given** an authenticated user with activity, **When** they open the dashboard, **Then** only their own transactions appear in newest-first order.
3. **Given** a narrow mobile viewport, **When** the dashboard is rendered, **Then** its content and actions remain usable without horizontal scrolling.
4. **Given** any app screen, **When** it is displayed, **Then** a visible notice identifies all balances and transactions as simulated.

---

### Story 3 — Add simulated funds (Priority: P1)

An authenticated user can add a valid amount to their own demo balance. The UI clearly identifies this as a simulation and does not imply a real deposit.

**Why P1**: Adding funds is a core requested flow and enables the user to exercise transfers.

**Independent Test**: Add a valid amount and verify the balance and transaction history update; submit invalid values and verify no account state changes.

**Acceptance Scenarios**:
1. **Given** an authenticated user, **When** they add a positive valid amount, **Then** their demo balance increases and a demo-funding transaction is recorded.
2. **Given** an amount that is zero, negative, malformed, or exceeds the configured per-operation limit, **When** they submit it, **Then** a clear validation error is shown and the balance is unchanged.
3. **Given** any add-funds screen or confirmation, **When** it is displayed, **Then** the user can see that no real money or payment method is involved.
4. **Given** an amount with more than two fractional digits, **When** it is submitted, **Then** it is rejected and the balance remains unchanged.

---

### Story 4 — Transfer simulated funds to another user (Priority: P1)

An authenticated user can transfer a valid amount to another registered app user using that user's email address.

**Why P1**: Transfers are a core requested flow and must keep both account balances and transaction histories consistent.

**Independent Test**: Register two users, fund one, transfer between them, and verify both balances and histories; test invalid and insufficient-funds cases.

**Acceptance Scenarios**:
1. **Given** a sender with sufficient demo funds and a different existing recipient, **When** the sender submits a valid transfer, **Then** the sender is debited, the recipient is credited, and both see the corresponding transfer activity.
2. **Given** insufficient funds, a missing recipient, a self-transfer, or an invalid amount, **When** the sender submits a transfer, **Then** a helpful error is shown and neither account changes.
3. **Given** two concurrent transfers that together exceed the sender's balance, **When** both are processed, **Then** no overdraft occurs and each accepted transfer is recorded exactly once.
4. **Given** a valid transfer, **When** the sender reviews it, **Then** recipient and amount are clearly shown before confirmation.
5. **Given** a successful transfer, **When** its activity is displayed, **Then** only the sender and recipient can see their respective transaction details.
6. **Given** a transfer is retried with the same idempotency key and payload, **When** the API receives the retry, **Then** it returns the original result without posting a second transfer.
7. **Given** an idempotency key is reused with a different payload, **When** the API receives the request, **Then** it returns a conflict and leaves balances unchanged.
8. **Given** an authenticated user enters at least three characters in the recipient email field, **When** matching accounts exist, **Then** up to five matching email suggestions appear, excluding the current user.
9. **Given** the user enters fewer than three characters, **When** the field changes, **Then** no recipient lookup is performed.

---

## 3. Technical Design

### 3.1 Tech Stack Context

The user selected React for the frontend. The workspace is greenfield; no prior stack configuration exists. Pin these versions in the initial manifests:

- **Runtime**: Node.js 26.13.0
- **Frontend**: React 19.3.1, TypeScript 7.0.2, Vite 8.4.1
- **Backend**: Express 5.3.0 with TypeScript
- **Database**: SQLite via better-sqlite3 13.2.0
- **Testing**: Vitest 5.1.2 and Playwright 1.65.2
- **Version constraints**: Use only features available in these versions and their compatible type packages. Keep exact dependency versions and a lockfile.

### 3.2 Architecture Fit

Greenfield application; no existing architecture or patterns were found. Keep the frontend, API, persistence, and tests in clear modules. The API is the authority for authentication, validation, balances, and transfers; the client must not calculate or persist authoritative account balances.

### 3.3 Data Model Changes

Initial schema:

- **User**: ID, normalized unique email, password hash, created timestamp.
- **Account**: ID, user ID, integer balance in minor currency units, created/updated timestamps.
- **Transaction**: ID, type (`demo_funding` or `transfer`), amount in minor units, sender account (nullable for demo funding), recipient account, status, optional reference, created timestamp.

Store monetary values as integer paise, never floating-point currency. Accept at most two fractional digits, format as INR, and enforce a ₹100,000 per-operation cap. Enforce referential integrity and use a database transaction for each funding or transfer operation. Transfers must debit and credit accounts atomically and must not permit a negative balance.

### 3.4 API Design

JSON REST API under `/api/v1`:

- `POST /api/v1/auth/register` — create account and establish session.
- `POST /api/v1/auth/login` — authenticate and establish session.
- `POST /api/v1/auth/logout` — invalidate session.
- `GET /api/v1/auth/me` — return the current user's public profile.
- `GET /api/v1/auth/csrf` — return the session-bound CSRF token for browser requests.
- `GET /api/v1/account` — return the authenticated user's simulated balance.
- `GET /api/v1/transactions?limit=&cursor=` — return only the authenticated user's activity.
- `GET /api/v1/recipients/suggestions?prefix=` — after three or more normalized prefix characters, return up to five registered demo-account email matches, excluding the authenticated user. Requires authentication; apply rate limiting and return only email addresses needed for recipient selection.

- `POST /api/v1/funds` — accept `{ "amountPaise": integer }`, validate and add simulated funds, and persist an auditable demo-funding transaction.
- `POST /api/v1/transfers` — accept `{ "recipientEmail": string, "amountPaise": integer }` and an `Idempotency-Key` header; validate and perform an atomic transfer. An identical retry returns the original result; reusing the key with a different payload returns `409 Conflict` without changing balances.

Successful responses use `{ "data": ... }`; errors use `{ "error": { "code": string, "message": string, "details"?: ... } }` with semantic HTTP status codes. Registration/login return `201`/`200` respectively and establish the session cookie; logout returns `204`; invalid input returns `422`, unauthenticated requests `401`, and rate-limited requests `429`.

All private routes require a valid server-side session. Normalize email addresses and validate every input server-side. Hash passwords using Node's scrypt API with a per-user salt. Use cryptographically random opaque session tokens stored only as hashes in SQLite, rotate them on registration/login, expire sessions after 12 hours, and invalidate them on logout. The cookie is HttpOnly, SameSite=Strict, and Secure in production. Require an exact same-origin `Origin` on every state-changing request and a matching session-bound `X-CSRF-Token` on authenticated state-changing requests; registration/login are protected by Origin validation and SameSite=Strict cookies before the authenticated session exists. Do not enable permissive CORS. Limit registration and login to 10 requests per IP per 15 minutes. API amounts are positive integer paise, at most ₹10,000,000 (₹100,000), and the UI formats them as INR. This API has no real payment, bank-link, or cash-out functionality.

### 3.5 Component / Module Design

- **Frontend**: responsive app shell, login/register forms, account dashboard, balance card, activity list, add-demo-funds form, transfer form with debounced accessible recipient-email suggestions, confirmation/error feedback, and reusable loading/empty states. Use a cohesive visual system with strong typography, restrained color, clear hierarchy, and accessible form controls.
- **Backend**: auth/session module, account, recipient-suggestion and transaction routes, input validation, account/transfer service, SQLite repository/schema, and centralized error handling.
- **Tests**: unit tests for validation and money rules; API integration tests for auth, account isolation, suggestions, funding, transfers, and concurrency; browser tests for core responsive user journeys and accessible interactions.

## 4. Non-Functional Requirements

| Requirement | Target | Measurement |
|------------|--------|-------------|
| Performance | Dashboard and local API responses under 500ms p95 in a local test environment | Measure representative API and browser flows |
| Security | Passwords hashed; protected routes authenticated; input validated; sessions protected; account data isolated; no secrets committed | Automated API tests and security review |
| Accessibility | WCAG 2.2 AA-oriented controls, labels, contrast, keyboard use, and status announcements | Accessibility checks and keyboard walkthrough |
| Test Coverage | At least 80% coverage for backend business logic; all acceptance scenarios exercised | Unit/integration coverage and browser acceptance tests |
| Data integrity | No negative balances; transfer debit/credit atomic; amounts stored in integer minor units | API integration and concurrency tests |
| Demo clarity | Prominent notice that all balances and transactions are simulated | Verify notice on funding and transfer surfaces |

## 5. Constitution Check

No project constitution exists in the empty workspace; these checks remain provisional until project principles are established.

- [ ] Existing project principles: None found; establish or confirm before implementation.
- [x] TDD: Acceptance scenarios will be translated into failing tests before implementation.
- [x] Security: No real financial integrations or secrets; hash passwords and validate inputs at API boundaries.
- [x] Data integrity: Use integer minor units and atomic database transactions for balance changes.
- [x] Accessibility: Design and verify responsive, keyboard-accessible flows.

## 6. Open Questions & Risks

| # | Question / Risk | Owner | Status |
|---|----------------|-------|--------|
| 1 | This is a demonstration only and is not suitable for real banking, payments, or production financial use without a separate security, regulatory, and provider design. | Product | Acknowledged in scope |

## 7. Spec History

| Date | Change | Author |
|------|--------|--------|
| 2026-12-03 | Initial draft for simulated banking starter app | Zerovity SDD |
| 2026-12-03 | Confirmed React/INR scope; completed API, responsive UI, and acceptance verification | Copilot |
| 2026-12-03 | Added authenticated, bounded recipient email autocomplete and browser verification | Copilot |
