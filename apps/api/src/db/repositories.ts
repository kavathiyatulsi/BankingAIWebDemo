import { randomUUID } from 'node:crypto'
import type Database from 'better-sqlite3'
import { initializeSchema } from './schema.js'

export interface UserRow {
  id: string
  email: string
  password_hash: string
  created_at: string
}

export interface AccountRow {
  id: string
  user_id: string
  balance_paise: number
  created_at: string
  updated_at: string
}

export interface SessionRow {
  token_hash: string
  csrf_hash: string
  user_id: string
  expires_at: number
}

export interface TransactionRow {
  id: string
  type: 'demo_funding' | 'transfer'
  amount_paise: number
  sender_account_id: string | null
  recipient_account_id: string
  status: 'completed'
  reference: string | null
  created_at: string
  sender_email: string | null
  recipient_email: string
}

export interface IdempotencyRow {
  payload_hash: string
  response_json: string
}

export class Repositories {
  constructor(readonly database: Database.Database) {
    initializeSchema(database)
  }

  createUserAndAccount(email: string, passwordHash: string): { user: UserRow; account: AccountRow } {
    const now = new Date().toISOString()
    const user = { id: randomUUID(), email, password_hash: passwordHash, created_at: now }
    const account = { id: randomUUID(), user_id: user.id, balance_paise: 0, created_at: now, updated_at: now }
    const operation = this.database.transaction(() => {
      this.database.prepare(
        'INSERT INTO users (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)',
      ).run(user.id, user.email, user.password_hash, user.created_at)
      this.database.prepare(
        'INSERT INTO accounts (id, user_id, balance_paise, created_at, updated_at) VALUES (?, ?, 0, ?, ?)',
      ).run(account.id, account.user_id, now, now)
    })
    operation()
    return { user, account }
  }

  findUserByEmail(email: string): UserRow | undefined {
    return this.database.prepare('SELECT * FROM users WHERE email = ?').get(email) as UserRow | undefined
  }

  findRecipientSuggestions(prefix: string, excludeUserId: string): Array<{ email: string }> {
    return this.database.prepare(`
      SELECT email
      FROM users
      WHERE id != ?
        AND substr(email, 1, length(?)) = ? COLLATE NOCASE
      ORDER BY email COLLATE NOCASE ASC
      LIMIT 5
    `).all(excludeUserId, prefix, prefix) as Array<{ email: string }>
  }

  findUserById(id: string): UserRow | undefined {
    return this.database.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined
  }

  findAccountByUserId(userId: string): AccountRow | undefined {
    return this.database.prepare('SELECT * FROM accounts WHERE user_id = ?').get(userId) as AccountRow | undefined
  }

  findAccountById(id: string): AccountRow | undefined {
    return this.database.prepare('SELECT * FROM accounts WHERE id = ?').get(id) as AccountRow | undefined
  }

  createSession(tokenHash: string, csrfHash: string, userId: string, expiresAt: number): void {
    this.database.prepare(
      'INSERT INTO sessions (token_hash, csrf_hash, user_id, expires_at) VALUES (?, ?, ?, ?)',
    ).run(tokenHash, csrfHash, userId, expiresAt)
  }

  findSession(tokenHash: string, now: number): SessionRow | undefined {
    return this.database.prepare(
      'SELECT * FROM sessions WHERE token_hash = ? AND expires_at > ?',
    ).get(tokenHash, now) as SessionRow | undefined
  }

  deleteSession(tokenHash: string): void {
    this.database.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash)
  }

  deleteExpiredSessions(now: number): void {
    this.database.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now)
  }

  updateBalance(accountId: string, amountPaise: number, direction: 'credit' | 'debit'): number {
    const comparison = direction === 'credit' ? 'balance_paise <= ?' : 'balance_paise >= ?'
    const delta = direction === 'credit' ? '+' : '-'
    const threshold = direction === 'credit' ? Number.MAX_SAFE_INTEGER - amountPaise : amountPaise
    const result = this.database.prepare(
      `UPDATE accounts SET balance_paise = balance_paise ${delta} ?, updated_at = ?
       WHERE id = ? AND ${comparison}`,
    ).run(amountPaise, new Date().toISOString(), accountId, threshold)
    if (result.changes !== 1) return -1
    return this.findAccountById(accountId)?.balance_paise ?? -1
  }

  createTransaction(input: {
    type: 'demo_funding' | 'transfer'
    amountPaise: number
    senderAccountId: string | null
    recipientAccountId: string
    reference?: string | null
  }): TransactionRow {
    const row = {
      id: randomUUID(),
      type: input.type,
      amount_paise: input.amountPaise,
      sender_account_id: input.senderAccountId,
      recipient_account_id: input.recipientAccountId,
      status: 'completed' as const,
      reference: input.reference ?? null,
      created_at: new Date().toISOString(),
    }
    this.database.prepare(`
      INSERT INTO transactions
        (id, type, amount_paise, sender_account_id, recipient_account_id, status, reference, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      row.id,
      row.type,
      row.amount_paise,
      row.sender_account_id,
      row.recipient_account_id,
      row.status,
      row.reference,
      row.created_at,
    )
    return row as TransactionRow
  }

  findVisibleTransactions(
    accountId: string,
    limit: number,
    cursor?: { createdAt: string; id: string },
  ): TransactionRow[] {
    const query = `
      SELECT t.*, sender.email AS sender_email, recipient.email AS recipient_email
      FROM transactions t
      LEFT JOIN accounts sender_account ON sender_account.id = t.sender_account_id
      LEFT JOIN users sender ON sender.id = sender_account.user_id
      JOIN accounts recipient_account ON recipient_account.id = t.recipient_account_id
      JOIN users recipient ON recipient.id = recipient_account.user_id
      WHERE (t.sender_account_id = ? OR t.recipient_account_id = ?)
        ${cursor ? 'AND (t.created_at < ? OR (t.created_at = ? AND t.id < ?))' : ''}
      ORDER BY t.created_at DESC, t.id DESC
      LIMIT ?
    `
    const values: (string | number)[] = cursor
      ? [accountId, accountId, cursor.createdAt, cursor.createdAt, cursor.id, limit]
      : [accountId, accountId, limit]
    return this.database.prepare(query).all(...values) as TransactionRow[]
  }

  findIdempotency(accountId: string, key: string): IdempotencyRow | undefined {
    return this.database.prepare(
      'SELECT payload_hash, response_json FROM idempotency_records WHERE account_id = ? AND idempotency_key = ?',
    ).get(accountId, key) as IdempotencyRow | undefined
  }

  saveIdempotency(
    accountId: string,
    key: string,
    payloadHash: string,
    responseJson: string,
    createdAt: string,
  ): void {
    this.database.prepare(`
      INSERT INTO idempotency_records (account_id, idempotency_key, payload_hash, response_json, created_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(accountId, key, payloadHash, responseJson, createdAt)
  }
}
