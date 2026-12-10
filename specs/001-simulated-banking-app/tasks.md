# Executable Tasks: Simulated Banking Starter App

Tasks are mapped to `specs/001-simulated-banking-app/plan.md`. Execute tests before the corresponding application implementation. Project-specific agents are defined under `.github/agents/`.

## Task: T0.1 — Pin workspace stack and scripts

**Phase**: Phase 0  
**Feature**: 001-simulated-banking-app  
**Spec**: specs/001-simulated-banking-app/spec.md#technical-design  
**Status**: completed  
**Priority**: P1  
**Agent**: Project setup  
**Depends on**: none

### Description

Create the npm workspace and exact dependency manifests for Node.js 26.13.0, React 19.3.1, TypeScript 7.0.2, Vite 8.4.1, Express 5.3.0, better-sqlite3 13.2.0, Zod 4.6.7, Helmet 8.3.0, express-rate-limit 8.7.5, Vitest 5.1.2, Supertest 7.3.2, and Playwright 1.65.2. Add `.nvmrc`, `.zerovity/stack.json`, root scripts for dev/build/typecheck/test/verify, and a lockfile. Ensure React DOM and type packages are compatible with the pinned versions.

### Acceptance

- Runtime and libraries match spec section 3.1.
- A clean install resolves from the committed lockfile and all workspace scripts are discoverable.

### Tech Notes

- Node.js 26.13.0; use npm workspaces.
- Selected package engine requirements support Node 26.
- Keep exact versions and commit `package-lock.json`; do not use floating `latest` dependency ranges.

### Tests

- [ ] Unit: none; this task creates tooling.
- [ ] Integration: `npm ci` succeeds from a clean dependency state.
- [ ] E2E: none.

---

## Task: T0.2 — Create web and API skeletons

**Phase**: Phase 0  
**Feature**: 001-simulated-banking-app  
**Spec**: specs/001-simulated-banking-app/spec.md#technical-design  
**Status**: completed  
**Priority**: P1  
**Agent**: Project setup  
**Depends on**: T0.1

### Description

Create separate `apps/web` and `apps/api` TypeScript workspaces with minimal app entry points, shared development scripts, strict type checking, and Vite-to-API same-origin development proxy for `/api/v1`. Do not implement product flows.

### Acceptance

- Both app workspaces start and type-check independently.
- Browser API requests can use `/api` without permissive cross-origin configuration.

### Tech Notes

- React 19.3.1, Vite 8.4.1, Express 5.3.0, TypeScript 7.0.2.
- Keep Vite and Express configuration compatible with Node.js 26.13.0.

### Tests

- [ ] Unit: skeleton code type-checks.
- [ ] Integration: root dev command starts both workspaces.
- [ ] E2E: verify a minimal web page can reach the API health endpoint.

---

## Task: T0.3 — Document local setup and demo scope

**Phase**: Phase 0  
**Feature**: 001-simulated-banking-app  
**Spec**: specs/001-simulated-banking-app/spec.md#problem-statement  
**Status**: completed  
**Priority**: P1  
**Agent**: Project setup  
**Depends on**: T0.1, T0.2

### Description

Write the root README with setup, local run, test, and verification instructions. Add `.env.example` containing only non-secret local configuration names and safe development defaults. State clearly that no real money, bank connection, payment provider, or cash-out is supported.

### Acceptance

- A new developer can follow the documented commands to start and test the app.
- Demo-only limitations are prominent; no credentials or secrets are committed.

### Tech Notes

- Use the exact commands exposed by root workspace scripts.
- Never put actual secret values in `.env.example`.

### Tests

- [ ] Unit: none.
- [ ] Integration: follow the documented clean install and start flow.
- [ ] E2E: none.

---

## Task: T0.4 — Create workspace agent profiles

**Phase**: Phase 0  
**Feature**: 001-simulated-banking-app  
**Spec**: specs/001-simulated-banking-app/plan.md#architecture-decisions  
**Status**: completed  
**Priority**: P1  
**Agent**: Project setup  
**Depends on**: none

### Description

Create project-scoped VS Code custom agents for design/frontend, API/persistence, and test/verification, with clear role boundaries and simulated-only safeguards.

### Acceptance

- `.github/agents/banking-ui.agent.md`, `banking-api.agent.md`, and `banking-test.agent.md` exist with valid YAML frontmatter and scoped instructions.
- Profiles keep implementation work separate and explicitly forbid real financial integrations.

### Tech Notes

- VS Code workspace custom agents use `.github/agents/*.agent.md`.
- Leave model selection to the host default.

### Tests

- [ ] Unit: inspect YAML frontmatter and required description fields.
- [ ] Integration: confirm the three profiles appear in VS Code's agent picker.
- [ ] E2E: none.

---

## Task: T1.1 — Define visual and interaction contract

**Phase**: Phase 1  
**Feature**: 001-simulated-banking-app  
**Spec**: specs/001-simulated-banking-app/spec.md#component--module-design  
**Status**: completed  
**Priority**: P1  
**Agent**: Banking Demo UI Designer  
**Depends on**: none

### Description

Create `specs/001-simulated-banking-app/ui-design.md` before implementing UI. Define a coherent banking-style visual language, layout, responsive behavior, login/register, dashboard, activity, add-funds, transfer review/confirmation, loading/empty/error states, and a persistent simulated-money banner. Include keyboard, labels, focus, contrast, and status announcement expectations.

### Acceptance

- Design covers all frontend components and display states in spec section 3.5.
- Demo-only disclosure remains visible and the design does not suggest real deposits.
- Layout can be tested at mobile and desktop viewport sizes.

### Tech Notes

- React 19.3.1; WCAG 2.2 AA-oriented interaction requirements.
- Do not add a UI framework unless approved.

### Tests

- [ ] Unit: none.
- [ ] Integration: review design contract against every UI acceptance scenario.
- [ ] E2E: contract identifies mobile, keyboard, and status-message test cases.

---

## Task: T1.2 — Write authentication and isolation API tests

**Phase**: Phase 1  
**Feature**: 001-simulated-banking-app  
**Spec**: specs/001-simulated-banking-app/spec.md#story-1--create-an-account-and-sign-in-priority-p1  
**Status**: completed  
**Priority**: P1  
**Agent**: Banking Demo Test Engineer  
**Depends on**: T0.1, T0.2

### Description

Add failing API integration tests for registration, duplicate/invalid email, password validation, login, generic credential failure, session cookie protections, logout invalidation, protected routes, and account/transaction isolation between two users.

### Acceptance

- Tests trace to all Story 1 scenarios and account isolation requirement.
- Tests use isolated temporary SQLite data and fake credentials only.

### Tech Notes

- Vitest 5.1.2 and Supertest 7.3.2.
- Do not weaken assertions to match missing implementation.

### Tests

- [ ] Unit: validation and password helper boundaries.
- [ ] Integration: registration/login/logout/session/cross-user access.
- [ ] E2E: none.

---

## Task: T1.3 — Write funding and transfer API tests

**Phase**: Phase 1  
**Feature**: 001-simulated-banking-app  
**Spec**: specs/001-simulated-banking-app/spec.md#story-3--add-simulated-funds-priority-p1  
**Status**: completed  
**Priority**: P1  
**Agent**: Banking Demo Test Engineer  
**Depends on**: T1.2

### Description

Write failing API tests for funding and transfers: valid amounts, zero/negative/malformed values, over-limit, more than two decimals, insufficient funds, missing/self recipient, sender/recipient histories, private transaction visibility, atomic rollback, and concurrent debits that exceed available funds.

### Acceptance

- All Story 3 and Story 4 API outcomes have explicit assertions.
- Values are integer paise; amount caps are enforced server-side.

### Tech Notes

- Vitest 5.1.2; use integer test fixtures and deterministic SQLite transactions.
- Assert rejected operations leave balances and transaction records unchanged.

### Tests

- [ ] Unit: paise parsing, limits, and error mapping.
- [ ] Integration: funding/transfer/visibility/rollback/concurrency.
- [ ] E2E: none.

---

## Task: T1.4 — Write browser acceptance tests

**Phase**: Phase 1  
**Feature**: 001-simulated-banking-app  
**Spec**: specs/001-simulated-banking-app/spec.md#user-scenarios--acceptance-criteria  
**Status**: completed  
**Priority**: P1  
**Agent**: Banking Demo Test Engineer  
**Depends on**: T1.1, T0.2

### Description

Add Playwright journeys for registration/login, dashboard empty/activity state, simulated funding, transfer review and success, invalid input feedback, persistent demo disclosure, mobile layout without horizontal overflow, and keyboard-accessible form flows. Capture expected initial failures before UI implementation.

### Acceptance

- Browser tests trace to Stories 1–4 and exercise narrow and desktop viewports.
- Interactions use accessible labels/roles rather than brittle implementation selectors.

### Tech Notes

- Playwright 1.65.2; no external financial services.

### Tests

- [ ] Unit: none.
- [ ] Integration: run against local web/API workspaces.
- [ ] E2E: all journeys and responsive/keyboard checks described above.

---

## Task: T2.1 — Create SQLite schema and repositories

**Phase**: Phase 2  
**Feature**: 001-simulated-banking-app  
**Spec**: specs/001-simulated-banking-app/spec.md#data-model-changes  
**Status**: completed  
**Priority**: P1  
**Agent**: Banking Demo API Engineer  
**Depends on**: T1.2

### Description

Implement schema initialization and repositories for users, accounts, transactions, and sessions. Add uniqueness/foreign-key constraints, hashed session token storage with expiry, integer-paise balances, and indexes for authenticated activity queries.

### Acceptance

- New database initializes reproducibly.
- Constraints prevent duplicate normalized email, orphan records, and invalid balance state.
- Session table never stores raw browser session tokens.

### Tech Notes

- better-sqlite3 13.2.0 on Node.js 26.13.0.
- Enable foreign keys and use explicit transaction boundaries.

### Tests

- [ ] Unit: schema/repository validation and row mapping.
- [ ] Integration: migrations/init, constraints, expiry query, transaction rollback.
- [ ] E2E: none.

---

## Task: T2.2 — Configure API middleware and request validation

**Phase**: Phase 2  
**Feature**: 001-simulated-banking-app  
**Spec**: specs/001-simulated-banking-app/spec.md#api-design  
**Status**: completed  
**Priority**: P1  
**Agent**: Banking Demo API Engineer  
**Depends on**: T2.1

### Description

Configure Express routing under `/api/v1`, JSON size limits, Zod request validation, Helmet, centralized non-sensitive error mapping, exact same-origin validation for all mutations and session-bound CSRF checks for authenticated mutations, no permissive CORS, and login/register rate limiting. Registration/login require Origin validation and rely on SameSite=Strict before authenticated session exists. Use predictable `{ error: { code, message, details? } }` responses and semantic status codes.

### Acceptance

- Invalid input is rejected before state changes.
- Unsafe cross-origin requests and throttled auth attempts are rejected.
- Internal exception details and secrets are not returned to clients.

### Tech Notes

- Express 5.3.0, Zod 4.6.7, Helmet 8.3.0, express-rate-limit 8.7.5.
- Configure local origin from environment; production cookies use Secure.

### Tests

- [ ] Unit: Zod schemas and error response serialization.
- [ ] Integration: origin rejection, rate limiting, body size, safe error responses.
- [ ] E2E: none.

---

## Task: T2.3 — Implement authentication and server-side sessions

**Phase**: Phase 2  
**Feature**: 001-simulated-banking-app  
**Spec**: specs/001-simulated-banking-app/spec.md#story-1--create-an-account-and-sign-in-priority-p1  
**Status**: completed  
**Priority**: P1  
**Agent**: Banking Demo API Engineer  
**Depends on**: T2.2

### Description

Implement registration, login, logout, `/auth/me`, and `/auth/csrf`. Use Node crypto password hashing with per-user salt and an appropriately expensive scrypt configuration; generate opaque random session tokens, store only token hashes and expiration, rotate on register/login, issue a session-bound CSRF token, expire after 12 hours, and clear/invalidate on logout.

### Acceptance

- All Story 1 scenarios pass.
- Cookies are HttpOnly and SameSite=Strict; Secure is enabled in production.
- Unsafe requests require same-origin `Origin` and a valid `X-CSRF-Token`.
- Failed login responses do not disclose whether an email is registered.

### Tech Notes

- Node.js 26.13.0 crypto APIs; keep password verification async.
- Require allowed Origin on unsafe requests; no wildcard CORS.

### Tests

- [ ] Unit: password hash/verify, token generation/hash/expiry.
- [ ] Integration: registration, login, logout, invalidation, cookie attributes, generic failures.
- [ ] E2E: registration/login/logout journey.

---

## Task: T2.4 — Implement account and activity read endpoints

**Phase**: Phase 2  
**Feature**: 001-simulated-banking-app  
**Spec**: specs/001-simulated-banking-app/spec.md#story-2--view-a-personal-account-dashboard-priority-p1  
**Status**: completed  
**Priority**: P1  
**Agent**: Banking Demo API Engineer  
**Depends on**: T2.3

### Description

Implement authenticated `GET /account` and paginated `GET /transactions?limit=&cursor=`. Resolve ownership only from the session; return activity newest-first and visible only to the authenticated account owner.

### Acceptance

- Dashboard read scenarios return an empty list or the user's own activity.
- Unauthenticated and cross-user requests cannot access account information.
- Pagination is bounded and deterministic.

### Tech Notes

- Express 5.3.0; integer paise in API responses.
- Use parameterized SQLite queries.

### Tests

- [ ] Unit: pagination bounds and response mapping.
- [ ] Integration: session enforcement, ownership, ordering, pagination.
- [ ] E2E: dashboard account and activity rendering.

---

## Task: T3.1 — Implement simulated funding operation

**Phase**: Phase 3  
**Feature**: 001-simulated-banking-app  
**Spec**: specs/001-simulated-banking-app/spec.md#story-3--add-simulated-funds-priority-p1  
**Status**: completed  
**Priority**: P1  
**Agent**: Banking Demo API Engineer  
**Depends on**: T2.4, T1.3

### Description

Implement `POST /funds` for the authenticated user's account only. Validate positive integer paise and the ₹100,000 cap; atomically update balance and persist a `demo_funding` activity record.

### Acceptance

- Valid operations increase the balance and create one activity record.
- Invalid, over-limit, or sub-paise requests make no state change.
- API response clearly identifies operation as demo funding.

### Tech Notes

- Amount is integer paise; never use floating-point currency.
- better-sqlite3 transactions must include balance update and activity insert.

### Tests

- [ ] Unit: amount conversion, precision, positivity, cap.
- [ ] Integration: success, rejection, rollback, account ownership.
- [ ] E2E: funding result and simulated-only message.

---

## Task: T3.2 — Implement atomic simulated transfers

**Phase**: Phase 3  
**Feature**: 001-simulated-banking-app  
**Spec**: specs/001-simulated-banking-app/spec.md#story-4--transfer-simulated-funds-to-another-user-priority-p1  
**Status**: completed  
**Priority**: P1  
**Agent**: Banking Demo API Engineer  
**Depends on**: T3.1

### Description

Implement `POST /transfers` using the authenticated sender account and normalized recipient email. Reject unknown/self recipients, invalid amounts, cap violations, and insufficient funds. Debit, credit, and record transfer activity atomically. Use a request idempotency key or equivalent deduplication to prevent duplicate submissions.

### Acceptance

- Successful transfers credit/debit once and persist activity for both parties.
- Rejections or database failures leave both balances unchanged.
- Concurrent accepted transfers never result in a negative sender balance.

### Tech Notes

- Integer paise; SQLite transaction and conditional sender balance update.
- Add uniqueness for idempotency key scoped to authenticated sender.

### Tests

- [ ] Unit: request validation and transfer error mapping.
- [ ] Integration: success, self-transfer, unknown recipient, insufficient funds, duplicate key, rollback, concurrent transfers.
- [ ] E2E: review then confirm transfer.

---

## Task: T3.3 — Enforce transaction visibility and safe errors

**Phase**: Phase 3  
**Feature**: 001-simulated-banking-app  
**Spec**: specs/001-simulated-banking-app/spec.md#story-4--transfer-simulated-funds-to-another-user-priority-p1  
**Status**: completed  
**Priority**: P1  
**Agent**: Banking Demo API Engineer  
**Depends on**: T3.2

### Description

Ensure sender and recipient can see only their own side of a transfer, with the appropriate counterparty and amount. Return consistent validation/business errors without leaking database or internal details.

### Acceptance

- Neither unrelated users nor anonymous users can view transaction details.
- Sender and recipient see corresponding activity; no other account does.

### Tech Notes

- Derive visibility from authenticated account IDs.
- Query with parameterized SQL and explicit ownership predicates.

### Tests

- [ ] Unit: visibility response mapping.
- [ ] Integration: sender/recipient/unrelated-user/anonymous visibility and safe errors.
- [ ] E2E: activity appears for both participants after transfer.

---

## Task: T3.4 — Verify money integrity and concurrency

**Phase**: Phase 3  
**Feature**: 001-simulated-banking-app  
**Spec**: specs/001-simulated-banking-app/spec.md#story-4--transfer-simulated-funds-to-another-user-priority-p1  
**Status**: completed  
**Priority**: P1  
**Agent**: Banking Demo Test Engineer  
**Depends on**: T3.2, T3.3

### Description

Complete deterministic tests for concurrent transfers, idempotent retries, database rollback, precision boundaries, and balance/activity invariants. Do not alter production code in this task.

### Acceptance

- Concurrency tests prove no overdraft, duplicate posting, or partial transfer.
- Failed operations preserve both account balances and transaction history.

### Tech Notes

- Vitest 5.1.2; isolated SQLite databases per test.
- Avoid timing-only assertions; synchronize concurrent requests explicitly.

### Tests

- [ ] Unit: arithmetic and invariant checks.
- [ ] Integration: concurrency, retry, rollback, ledger consistency.
- [ ] E2E: none.

---

## Task: T3.5 — Add recipient email suggestions API

**Phase**: Phase 3  
**Feature**: 001-simulated-banking-app  
**Spec**: specs/001-simulated-banking-app/spec.md#story-4--transfer-simulated-funds-to-another-user-priority-p1  
**Status**: completed  
**Priority**: P2  
**Agent**: Banking Demo API Engineer  
**Depends on**: T2.4

### Description

Add authenticated `GET /api/v1/recipients/suggestions?prefix=`. Require at least three normalized characters, return no more than five prefix-matching registered user email addresses, and exclude the signed-in user. Apply a rate limit and parameterized query; do not return balances, names, account IDs, or transaction data.

### Acceptance

- Valid prefix requests return at most five email suggestions in deterministic order.
- Current user's own email is excluded; unauthenticated users receive 401.
- Prefixes under three characters and invalid/overlong prefixes are rejected or return no results consistently, without a broad directory listing.
- SQL wildcard characters are treated as literal prefix characters.

### Tech Notes

- Express 5.3.0, Zod 4.6.7, better-sqlite3 13.2.0.
- Normalize prefix to lowercase and use parameterized SQL with a literal-prefix comparison.
- Limit the endpoint to 30 requests per IP per minute.

### Tests

- [ ] Unit: prefix validation/normalization.
- [ ] Integration: auth, self exclusion, prefix matches, five-result cap, invalid prefix, rate limit.
- [ ] E2E: none.

---

## Task: T4.1 — Build responsive app shell and shared UI

**Phase**: Phase 4  
**Feature**: 001-simulated-banking-app  
**Spec**: specs/001-simulated-banking-app/spec.md#component--module-design  
**Status**: completed  
**Priority**: P1  
**Agent**: Banking Demo UI Designer  
**Depends on**: T1.1, T1.4

### Description

Implement the design contract: app shell, responsive navigation/layout, shared form controls, visible app-wide simulated-money banner, accessible status region, loading/empty/error states, and consistent typography/color hierarchy.

### Acceptance

- Every screen visibly identifies the product as a simulated demo.
- Layout works without horizontal overflow on mobile and desktop.
- Keyboard focus and errors/status announcements are perceivable.

### Tech Notes

- React 19.3.1, React DOM 19.3.1, Vite 8.4.1.
- Use semantic HTML and the project's approved styling approach.

### Tests

- [ ] Unit: reusable formatting/state components where appropriate.
- [ ] Integration: loading/error/empty states.
- [ ] E2E: responsive, disclosure, keyboard and accessibility assertions.

---

## Task: T4.2 — Build registration and login screens

**Phase**: Phase 4  
**Feature**: 001-simulated-banking-app  
**Spec**: specs/001-simulated-banking-app/spec.md#story-1--create-an-account-and-sign-in-priority-p1  
**Status**: completed  
**Priority**: P1  
**Agent**: Banking Demo UI Designer  
**Depends on**: T4.1, T2.3

### Description

Implement registration/login forms, validation feedback, pending states, safe generic credential errors, authenticated session restoration, and sign-out. Do not store passwords or session tokens in local storage.

### Acceptance

- All Story 1 browser journeys pass and protected routes redirect/return to login.
- Inputs have labels, keyboard support, and useful inline error feedback.

### Tech Notes

- React 19.3.1; use same-origin API requests with credentials as required by the cookie session.

### Tests

- [ ] Unit: client form validation and auth state transitions.
- [ ] Integration: API error/success handling.
- [ ] E2E: register, login, refresh, invalid login, logout.

---

## Task: T4.3 — Build account dashboard and activity list

**Phase**: Phase 4  
**Feature**: 001-simulated-banking-app  
**Spec**: specs/001-simulated-banking-app/spec.md#story-2--view-a-personal-account-dashboard-priority-p1  
**Status**: completed  
**Priority**: P1  
**Agent**: Banking Demo UI Designer  
**Depends on**: T4.2, T2.4

### Description

Build the account overview, INR balance card, recent activity list, empty/loading/error states, and clear entry points to demo funding and transfers. Format integer paise as INR for display only.

### Acceptance

- Balance and activity match the authenticated API response.
- Empty and populated dashboards are understandable; no client-side balance mutation is authoritative.
- Activity is newest-first and private.

### Tech Notes

- Use integer paise from API; format via `Intl.NumberFormat('en-IN', { currency: 'INR' })`.

### Tests

- [ ] Unit: paise-to-INR display and activity labels.
- [ ] Integration: dashboard refresh after server response.
- [ ] E2E: empty and active dashboard.

---

## Task: T4.4 — Build demo funding and transfer flows

**Phase**: Phase 4  
**Feature**: 001-simulated-banking-app  
**Spec**: specs/001-simulated-banking-app/spec.md#story-3--add-simulated-funds-priority-p1  
**Status**: completed  
**Priority**: P1  
**Agent**: Banking Demo UI Designer  
**Depends on**: T4.3, T3.1, T3.2

### Description

Implement add-demo-funds and recipient-email transfer forms. Validate amounts up to two decimals and ₹100,000, identify all operations as simulated, show a transfer review step before sending, prevent accidental duplicate submits, and present server-confirmed outcomes.

### Acceptance

- Story 3 and Story 4 journeys pass.
- Invalid/over-limit/insufficient balance states are explained and do not imply success.
- Transfer recipient and amount are visible before confirmation.

### Tech Notes

- Parse user-entered INR into integer paise without floating-point arithmetic.
- Never optimistically claim authoritative balance changes before API success.

### Tests

- [ ] Unit: amount input parsing and transfer review display.
- [ ] Integration: server error and success responses.
- [ ] E2E: funding, validation failures, transfer review, confirm, result.

---

## Task: T4.5 — Integrate web API client and proxy

**Phase**: Phase 4  
**Feature**: 001-simulated-banking-app  
**Spec**: specs/001-simulated-banking-app/spec.md#api-design  
**Status**: completed  
**Priority**: P1  
**Agent**: Banking Demo UI Designer  
**Depends on**: T4.4, T2.4, T3.3

### Description

Connect screens to documented `/api/v1` routes through a typed same-origin API client. Configure Vite `/api` proxy for local development; ensure credentials are sent for session cookies and display safe server errors.

### Acceptance

- No client-side hardcoded balances or fake successful operations.
- Browser/API calls work under local same-origin proxy and production same-origin serving.

### Tech Notes

- Use TypeScript 7.0.2 types for API payloads.
- Do not enable wildcard CORS or persist auth tokens in browser storage.

### Tests

- [ ] Unit: API client response/error handling.
- [ ] Integration: authenticated cookie requests through dev proxy.
- [ ] E2E: full UI flows exercise real local API.

---

## Task: T4.6 — Add accessible recipient autocomplete

**Phase**: Phase 4  
**Feature**: 001-simulated-banking-app  
**Spec**: specs/001-simulated-banking-app/spec.md#story-4--transfer-simulated-funds-to-another-user-priority-p1  
**Status**: completed  
**Priority**: P2  
**Agent**: Banking Demo UI Designer  
**Depends on**: T3.5, T4.5

### Description

Add a 300ms debounced lookup after at least three recipient-email characters. Render up to five suggestions in an accessible listbox/combobox, allow pointer and keyboard selection, exclude the current account, cancel or ignore stale requests, and show polite loading/no-results feedback. Selecting a suggestion populates the email field without submitting the transfer.

### Acceptance

- No request is sent for prefixes shorter than three characters.
- Suggestions appear for matching accounts and selection fills the recipient field.
- Keyboard arrows, Enter, Escape, and Tab behave predictably; screen readers receive useful state announcements.
- Lookup failures do not block manual email entry or leak unsafe error details.

### Tech Notes

- React 19.3.1; use same-origin authenticated `/api/v1` requests.
- Debounce and stale-response handling must prevent outdated suggestions replacing current results.

### Tests

- [ ] Unit: debounce and stale-query handling.
- [ ] Integration: loading, no-results, suggestion selection, fetch failure.
- [ ] E2E: type partial email, choose suggestion by keyboard and pointer, verify selected recipient.

---

## Task: T5.1 — Run integrated tests and coverage

**Phase**: Phase 5  
**Feature**: 001-simulated-banking-app  
**Spec**: specs/001-simulated-banking-app/spec.md#non-functional-requirements  
**Status**: completed  
**Priority**: P1  
**Agent**: Banking Demo Test Engineer  
**Depends on**: T3.4, T4.5

### Description

Run all unit, API integration, and browser acceptance tests from the root workspace. Reach at least 80% backend business-logic coverage and report any uncovered acceptance scenario without suppressing failures.

### Acceptance

- All acceptance tests pass with a clean install.
- Backend business-logic coverage is at least 80%.

### Tech Notes

- Vitest 5.1.2 and Playwright 1.65.2.
- Use deterministic test data and isolated local databases.

### Tests

- [ ] Unit: all unit suites.
- [ ] Integration: all API integration suites.
- [ ] E2E: all browser acceptance tests.

---

## Task: T5.2 — Review security-sensitive flows

**Phase**: Phase 5  
**Feature**: 001-simulated-banking-app  
**Spec**: specs/001-simulated-banking-app/spec.md#non-functional-requirements  
**Status**: completed  
**Priority**: P1  
**Agent**: Security reviewer  
**Depends on**: T5.1

### Description

Review registration, password hashing, session issuance/rotation/expiry, cookie/origin protections, account ownership, amount validation, transfer atomicity, rate limiting, and error handling. Fix high/critical findings before ship readiness.

### Acceptance

- No unresolved high/critical security findings.
- Review verifies demo-only constraints and no committed secrets.

### Tech Notes

- Review against spec security requirements and OWASP guidance.
- Do not add real banking or payment integrations.

### Tests

- [ ] Unit: add regression tests for any finding fixed.
- [ ] Integration: verify session, authorization, validation, and transaction invariants.
- [ ] E2E: rerun impacted user journeys.

---

## Task: T5.3 — Verify accessibility and responsive experience

**Phase**: Phase 5  
**Feature**: 001-simulated-banking-app  
**Spec**: specs/001-simulated-banking-app/spec.md#non-functional-requirements  
**Status**: completed  
**Priority**: P1  
**Agent**: Banking Demo Test Engineer  
**Depends on**: T5.1

### Description

Verify mobile/desktop layouts, keyboard-only flows, visible focus, labels, contrast, error/status announcements, and simulated-money disclosure across login, dashboard, funding, and transfer confirmation.

### Acceptance

- No horizontal overflow at supported mobile width.
- Critical flows work without a mouse and communicate success/errors accessibly.
- Any known accessibility gaps are fixed or explicitly reported.

### Tech Notes

- WCAG 2.2 AA-oriented checks and Playwright 1.65.2.

### Tests

- [ ] Unit: none.
- [ ] Integration: none.
- [ ] E2E: keyboard and responsive journeys with accessibility assertions.

---

## Task: T5.4 — Finalize setup and API documentation

**Phase**: Phase 5  
**Feature**: 001-simulated-banking-app  
**Spec**: specs/001-simulated-banking-app/spec.md#problem-statement  
**Status**: completed  
**Priority**: P2  
**Agent**: Banking Demo API Engineer  
**Depends on**: T5.2, T5.3

### Description

Finalize README setup/API route documentation, local test instructions, and explicit production exclusions. Ensure no docs imply users can deposit, withdraw, or transfer real funds.

### Acceptance

- Fresh setup and test instructions match actual scripts.
- API routes and demo-money behavior are documented accurately.

### Tech Notes

- Keep documentation aligned with the actual implementation and locked stack.

### Tests

- [ ] Unit: none.
- [ ] Integration: verify documented routes/commands against the app.
- [ ] E2E: none.
