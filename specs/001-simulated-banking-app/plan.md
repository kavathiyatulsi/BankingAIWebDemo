# Implementation Plan: Simulated Banking Starter App

**Branch**: `001-simulated-banking-app`  
**Date**: 2026-12-03  
**Spec**: `specs/001-simulated-banking-app/spec.md`  
**Status**: Implemented and verified, including recipient suggestions

---

## Technical Context

**Language/Runtime**: TypeScript 7.0.2 / Node.js 26.13.0  
**Framework**: React 19.3.1 + Vite 8.4.1; Express 5.3.0  
**Database**: SQLite via better-sqlite3 13.2.0  
**Testing**: Vitest 5.1.2; Playwright 1.65.2  
**Supporting packages**: React DOM 19.3.1; Zod 4.6.7; Helmet 8.3.0; express-rate-limit 8.7.5; Supertest 7.3.2  
**Version constraint**: Pin exact versions in manifests and commit the npm lockfile. Use Node.js 26.13.0 for development and CI. The selected package engine requirements support Node 26.

## Architecture Decisions

1. **Monorepo with `apps/web` and `apps/api`** — keep the React experience and API independently testable while sharing TypeScript contracts only when necessary.
2. **Versioned, API-owned money state** — expose JSON routes under `/api/v1`; accept and return amounts as integer paise. Format INR only for display. Enforce the ₹100,000 per-operation limit on the server.
3. **Server-side SQLite sessions** — use opaque cryptographically random session tokens; store only their hashes and expirations in SQLite. Rotate the session on registration/login and invalidate it on logout; expire after 12 hours.
4. **Browser request protections** — use HttpOnly, SameSite=Strict session cookies; require exact same-origin `Origin` on all mutations and session-bound `X-CSRF-Token` on authenticated mutations; registration/login rely on origin validation and SameSite=Strict before authenticated session exists. Do not enable permissive CORS; enable Helmet and production Secure cookies. Limit registration and login to 10 requests per IP per 15 minutes.
5. **Atomic ledger updates** — use SQLite transactions to insert activity and change balances together. Transfers update sender and recipient atomically and reject insufficient balance or self-transfer.
6. **Design-first, then code** — a UI/design agent will produce a concise visual/interaction contract from the spec before implementing screens. The contract is guidance for an accessible, responsive banking-style demo, not a financial product.
7. **Tests-first execution** — a testing agent creates acceptance and API tests before implementation agents change application code. API and UI agents then implement against the specified routes and test contracts.
8. **Bounded recipient discovery** — authenticated prefix lookup begins at three characters, excludes the current user, returns no more than five email-only matches, and is rate-limited. This still reveals matching demo account email addresses and is documented as a demo tradeoff.
9. **Demo-only safeguards** — clearly label the entire app and all funding/transfer actions as simulated; do not implement bank connections, card data, cash-out, or real payment services.

## Implementation Phases

### Phase 0 — Research & Setup

**Goal**: Establish a reproducible TypeScript workspace and verify selected dependency/runtime compatibility.

Tasks:
- [x] T0.1: Add root npm workspace, exact dependency manifests, lockfile, Node version declaration, and `.zerovity/stack.json` — `package.json`, `package-lock.json`, `.nvmrc`, `.zerovity/stack.json`
- [x] T0.2: Create web/API module skeletons and shared local development scripts — `apps/web/`, `apps/api/`, root scripts
- [x] T0.3: Document local startup, test commands, demo-only scope, and configuration — `README.md`, `.env.example`
- [x] T0.4: Create workspace-scoped Design, API, and Testing agent profiles — `.github/agents/banking-ui.agent.md`, `.github/agents/banking-api.agent.md`, `.github/agents/banking-test.agent.md`

Verification: `npm ci`, `npm run typecheck`, and `npm test` run successfully from the repository root.

### Phase 1 — Design Contract and Test Foundation

**Goal**: Establish a testable UI contract and failing acceptance tests before application implementation.
**Agent roles**: UI/design agent owns the design contract; testing agent owns tests and test harness.
**Tests first**: Define expected outcomes from all spec acceptance scenarios before implementing routes or screens.

Tasks:
- [x] T1.1: Produce responsive visual and interaction contract covering the app shell, login/register, dashboard, funding, transfer confirmation, errors, empty/loading states, and simulated-money disclosure — `specs/001-simulated-banking-app/ui-design.md`
- [x] T1.2: Add API test harness and failing tests for registration/login/logout, authorization, account isolation, and session expiry — `apps/api/test/`
- [x] T1.3: Add failing API tests for funding validation, paise precision, per-operation limit, atomic transfers, concurrency, and transaction visibility — `apps/api/test/`
- [x] T1.4: Add browser test harness and failing journeys for registration/login, dashboard, funding, transfer confirmation, mobile layout, and keyboard-accessible errors — `apps/web/e2e/`

Verification: Test harness starts; expected feature tests fail because implementation is not present; UI contract is approved against the spec.

### Phase 2 — API Foundation and Authentication

**Goal**: Deliver secure user registration/login and account-isolated read APIs.
**Tests first**: Complete and run T1.2 before API implementation.

Tasks:
- [x] T2.1: Create SQLite schema, migration/initialization, and repositories for users, accounts, sessions, and transactions — `apps/api/src/db/`
- [x] T2.2: Implement Express app configuration, Zod request validation, Helmet, safe errors, and origin/rate-limit middleware — `apps/api/src/`
- [x] T2.3: Implement password hashing, registration, login, logout, session rotation/expiry, and protected `/auth/me` — `apps/api/src/auth/`
- [x] T2.4: Implement account and newest-first transaction reads scoped to the authenticated user — `apps/api/src/accounts/`

Verification: Auth/API integration tests pass; unauthenticated access is rejected; two users cannot read each other's accounts or transaction activity.

### Phase 3 — Simulated Funding and Transfers

**Goal**: Deliver correct demo-money operations with atomic, auditable state changes.
**Tests first**: Complete and run T1.3 before implementing operations.

Tasks:
- [x] T3.1: Implement integer-paise parsing/validation and funding operation, capped at ₹100,000 — `apps/api/src/money/`
- [x] T3.2: Implement recipient lookup and atomic transfer debit, credit, and transaction records — `apps/api/src/transfers/`
- [x] T3.3: Enforce transaction visibility for sender/recipient only and return consistent API errors — `apps/api/src/transactions/`
- [x] T3.4: Verify rollback, duplicate submission handling, and concurrent transfer outcomes — `apps/api/test/`
- [x] T3.5: Add authenticated, rate-limited recipient suggestions with bounded prefix query — `apps/api/src/recipients/`

Verification: Funding and transfer API tests pass, including invalid precision, max limit, insufficient funds, self-transfer, visibility, rollback, and concurrency cases.

### Phase 4 — Design System and Web Experience

**Goal**: Deliver the polished, accessible, responsive React application using the Phase 1 design contract.
**Agent roles**: Design/frontend agent owns UI; API agent answers contract questions without changing the user-facing design scope.
**Tests first**: Browser tests from T1.4 define expected user journeys and UI feedback.

Tasks:
- [x] T4.1: Implement app shell, responsive navigation, shared form controls, status feedback, and persistent simulated-money banner — `apps/web/src/`
- [x] T4.2: Implement registration/login and authenticated session handling — `apps/web/src/auth/`
- [x] T4.3: Implement account dashboard, balance card, activity list, and empty/loading/error states — `apps/web/src/dashboard/`
- [x] T4.4: Implement add-demo-funds and review-before-send transfer flows with INR formatting and validation — `apps/web/src/transactions/`
- [x] T4.5: Integrate frontend API client with same-origin development proxy and production configuration — `apps/web/src/api/`, Vite config
- [x] T4.6: Add debounced, accessible suggestions to the transfer recipient field — `apps/web/src/App.tsx`

Verification: Browser tests pass at desktop and mobile viewport sizes; keyboard navigation and form error/status announcements work.

### Phase 5 — Integration, Security, and Ship Readiness

**Goal**: Verify the full app against the spec and document its demo-only constraints.

Tasks:
- [x] T5.1: Run all unit, API integration, and browser acceptance tests; achieve at least 80% backend business-logic coverage — test suites
- [x] T5.2: Run security review of authentication, session, money, and transfer paths; remediate findings — `apps/api/src/`
- [x] T5.3: Verify UI accessibility, responsive behavior, and prominence of simulated-money notices — `apps/web/`
- [x] T5.4: Update setup/API documentation and list production exclusions — `README.md`

Verification: `npm run verify` passes, all spec acceptance scenarios are covered, and the documentation makes clear that no real funds are involved.

## Dependency Map

```text
T0.1 → T0.2 → T1.2 → T2.1 → T2.2 → T2.3 → T2.4
                     ↘ T1.3 → T3.1 → T3.2 → T3.3 → T3.4
T0.2 → T1.1 → T1.4 → T4.1 → T4.2 → T4.3 → T4.4 → T4.5
T2.* + T3.* + T4.* → T5.1 → T5.2/T5.3 → T5.4
```

## Risk Mitigations

| Risk | Mitigation |
|------|------------|
| User mistakes demo balances for real money | Persistent simulated-money banner and explicit notices on all funding/transfer screens; exclude payment integrations. |
| Session theft or cross-site request abuse | Random opaque server-side sessions, hashed token storage, rotation, HttpOnly/SameSite cookies, origin validation, rate limits, and security review. |
| Double-spend or inconsistent transfer | Integer paise, transaction-scoped balance updates, database constraints, rollback tests, and concurrent transfer tests. |
| Private account/transaction data leak | Derive account ownership from authenticated session and test cross-user reads and transaction visibility. Email suggestions are documented, authenticated, self-excluding, capped at five, and rate-limited. |
| UI/API mismatch | Freeze routes and payload contracts in tests before parallel implementation; test same-origin integrated journeys. |

## Definition of Done

- [x] All acceptance scenarios from `spec.md` pass.
- [x] Backend business-logic coverage is at least 80%.
- [x] Security review has no unresolved high/critical findings.
- [x] Transfer state remains atomic and no balance can become negative.
- [x] Responsive UI is keyboard usable and communicates simulated-money scope.
- [x] README setup, tests, API behavior, and demo-only limitations are documented.
- [x] No real banking, payments, bank linking, card collection, or cash-out functionality exists.
