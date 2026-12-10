# Simulated Banking Demo

> **SIMULATED ONLY — NO REAL MONEY.** This is an educational starter app. Balances and transfers are fictional. It does not connect to banks, payment providers, cards, or financial networks and cannot deposit, withdraw, or move real money. Do not enter real financial or reused banking credentials.

The app includes account registration/login, a private demo balance, simulated funding, and transfers between registered demo users. It uses a React/Vite frontend, an Express API, and SQLite persistence.

## Requirements

- Node.js `26.13.0` (with nvm, run `nvm use`)
- npm and the committed `package-lock.json`

## Setup

```sh
nvm use
npm ci
cp .env.example .env
```

## Run locally

```sh
npm run dev
```

Open <http://localhost:5173>. The API is served through the same-origin Vite `/api` proxy; its health endpoint is <http://localhost:5173/api/health>. With the provided `.env.example`, local demo data is stored in the workspace-root `data/simulated-bank.sqlite`.

The app starts with no user accounts. Register two demo users to try a transfer. Each simulated add-funds or transfer operation is limited to ₹100,000.00. Amounts are stored as integer paise.

## API

All JSON routes are under `/api/v1`:

| Method | Route | Purpose |
| --- | --- | --- |
| `POST` | `/auth/register` | Create a demo account and sign in |
| `POST` | `/auth/login` | Sign in |
| `POST` | `/auth/logout` | End the current session |
| `GET` | `/auth/me` | Read the current profile |
| `GET` | `/auth/csrf` | Obtain the session-bound CSRF token |
| `GET` | `/account` | Read the current simulated balance |
| `GET` | `/transactions?limit=&cursor=` | Read the current user's activity |
| `POST` | `/funds` | Add fictional funds |
| `POST` | `/transfers` | Transfer fictional funds to another app user |

Private routes use server-side sessions. Authenticated mutations require the session cookie, same-origin `Origin`, and `X-CSRF-Token`; transfers also require an `Idempotency-Key`. The API never accepts client-supplied account IDs as authorization.

On the transfer screen, signed-in demo users can request up to five registered email suggestions after typing three characters. Their own email is excluded; suggestions expose matching demo-account email addresses only and are rate-limited.

## Verification

Run from the workspace root:

```sh
npm run typecheck
npm test
npm run test:coverage
npm run build
```

For browser tests, install the pinned Playwright Chromium browser once and run:

```sh
npx playwright install chromium
npm run test:e2e
```

`npm run verify` runs typechecking, API tests, coverage, production builds, and browser acceptance tests.

## Environment

Copy `.env.example` to `.env`. The example contains only non-secret local development settings. Never commit real secrets.

| Variable | Default | Purpose |
| --- | --- | --- |
| `WEB_PORT` | `5173` | Vite development server |
| `API_PORT` | `3001` | Express API |
| `FRONTEND_ORIGIN` | `http://localhost:5173` | Exact origin accepted by API mutations |
| `DATABASE_PATH` | `../../data/simulated-bank.sqlite` | Local SQLite file (relative to the API workspace) |

This starter is not a real banking or payment system and is not production-ready for handling real money or financial data.
