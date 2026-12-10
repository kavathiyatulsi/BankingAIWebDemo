import type Database from 'better-sqlite3'

export function initializeSchema(database: Database.Database): void {
  database.pragma('foreign_keys = ON')
  database.pragma('busy_timeout = 5000')
  database.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL COLLATE NOCASE UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      balance_paise INTEGER NOT NULL DEFAULT 0
        CHECK(typeof(balance_paise) = 'integer' AND balance_paise >= 0 AND balance_paise <= 9007199254740991),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      csrf_hash TEXT NOT NULL,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);
    CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL CHECK(type IN ('demo_funding', 'transfer')),
      amount_paise INTEGER NOT NULL
        CHECK(typeof(amount_paise) = 'integer' AND amount_paise > 0 AND amount_paise <= 10000000),
      sender_account_id TEXT REFERENCES accounts(id),
      recipient_account_id TEXT NOT NULL REFERENCES accounts(id),
      status TEXT NOT NULL CHECK(status = 'completed'),
      reference TEXT,
      created_at TEXT NOT NULL,
      CHECK(type != 'demo_funding' OR sender_account_id IS NULL),
      CHECK(type != 'transfer' OR sender_account_id IS NOT NULL)
    );
    CREATE INDEX IF NOT EXISTS transactions_sender_created_idx
      ON transactions(sender_account_id, created_at DESC, id DESC);
    CREATE INDEX IF NOT EXISTS transactions_recipient_created_idx
      ON transactions(recipient_account_id, created_at DESC, id DESC);

    CREATE TABLE IF NOT EXISTS idempotency_records (
      account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      idempotency_key TEXT NOT NULL,
      payload_hash TEXT NOT NULL,
      response_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY(account_id, idempotency_key)
    );
  `)
  database.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now())
}
