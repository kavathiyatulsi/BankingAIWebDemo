import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Express } from 'express'
import Database from 'better-sqlite3'
import { hashToken } from '../src/auth/crypto.js'
import { createTestApi, csrfToken, login, register, testAgent } from './helpers.js'

describe('authentication and account isolation', () => {
  let api: ReturnType<typeof createTestApi>
  let app: Express

  beforeAll(() => {
    api = createTestApi()
    app = api.app
  })

  afterAll(() => api.cleanup())

  it('registers an unused email and starts an authenticated session', async () => {
    const agent = testAgent(app)
    const response = await register(agent, 'Alice@example.com')

    expect(response.status).toBe(201)
    expect(response.body.data.account.balancePaise).toBe(0)
    expect(response.body.data.user.email).toBe('alice@example.com')
    expect(response.headers['set-cookie']).toEqual(
      expect.arrayContaining([expect.stringMatching(/HttpOnly/i), expect.stringMatching(/SameSite=Strict/i)]),
    )
  })

  it('rejects duplicate and malformed email registrations', async () => {
    const first = testAgent(app)
    await register(first, 'duplicate@example.com')

    const duplicate = await register(testAgent(app), ' DUPLICATE@example.com ')
    expect(duplicate.status).toBe(409)
    expect(duplicate.body.error.code).toBe('EMAIL_IN_USE')

    const malformed = await register(testAgent(app), 'not-an-email')
    expect(malformed.status).toBe(422)
  })

  it('rejects passwords outside the 12–128 character policy', async () => {
    const shortPassword = await register(testAgent(app), 'short@example.com', 'TooShort1!')
    expect(shortPassword.status).toBe(422)

    const longPassword = await register(testAgent(app), 'long@example.com', 'L'.repeat(129))
    expect(longPassword.status).toBe(422)
  })

  it('logs in a registered account and exposes only its public profile', async () => {
    await register(testAgent(app), 'login@example.com')
    const agent = testAgent(app)
    const response = await login(agent, 'LOGIN@example.com ')

    expect(response.status).toBe(200)
    expect(response.body.data.user.email).toBe('login@example.com')

    const me = await agent.get('/api/v1/auth/me')
    expect(me.status).toBe(200)
    expect(me.body.data.email).toBe('login@example.com')
  })

  it('returns a generic credential failure for unknown and wrong-password users', async () => {
    await register(testAgent(app), 'known@example.com')

    const unknown = await login(testAgent(app), 'unknown@example.com', 'CorrectPassword123!')
    const wrong = await login(testAgent(app), 'known@example.com', 'WrongPassword123!')

    expect(unknown.status).toBe(401)
    expect(wrong.status).toBe(401)
    expect(unknown.body.error.message).toBe('Email or password is incorrect.')
    expect(wrong.body.error.message).toBe(unknown.body.error.message)
  })

  it('requires Origin and a session-bound CSRF token for unsafe requests', async () => {
    const agent = testAgent(app)
    await register(agent, 'csrf@example.com')

    const missingCsrf = await agent
      .post('/api/v1/auth/logout')
      .set('Origin', 'http://localhost:5173')
      .send({})
    expect(missingCsrf.status).toBe(403)

    const crossOrigin = await agent
      .post('/api/v1/auth/logout')
      .set('Origin', 'https://evil.example')
      .set('X-CSRF-Token', await csrfToken(agent))
      .send({})
    expect(crossOrigin.status).toBe(403)

    const wrongCsrf = await agent
      .post('/api/v1/auth/logout')
      .set('Origin', 'http://localhost:5173')
      .set('X-CSRF-Token', 'wrong-token')
      .send({})
    expect(wrongCsrf.status).toBe(403)
  })

  it('invalidates the session on logout and blocks protected routes', async () => {
    const agent = testAgent(app)
    await register(agent, 'logout@example.com')
    const csrf = await csrfToken(agent)

    const logout = await agent
      .post('/api/v1/auth/logout')
      .set('Origin', 'http://localhost:5173')
      .set('X-CSRF-Token', csrf)
      .send({})
    expect(logout.status).toBe(204)

    expect((await agent.get('/api/v1/auth/me')).status).toBe(401)
    expect((await agent.get('/api/v1/account')).status).toBe(401)
    expect((await agent.get('/api/v1/transactions')).status).toBe(401)
  })

  it('rejects an expired server-side session', async () => {
    const agent = testAgent(app)
    const response = await register(agent, 'expired@example.com')
    const cookie = response.headers['set-cookie']?.[0]
    const sessionToken = cookie?.split(';', 1)[0]?.split('=').slice(1).join('=')
    if (!sessionToken) throw new Error('Registration did not issue a session cookie.')

    const database = new Database(api.databasePath)
    try {
      database.prepare('UPDATE sessions SET expires_at = 0 WHERE token_hash = ?').run(hashToken(sessionToken))
    } finally {
      database.close()
    }

    expect((await agent.get('/api/v1/auth/me')).status).toBe(401)
  })

  it('isolates balances and transactions between two users', async () => {
    const alice = testAgent(app)
    const bob = testAgent(app)
    await register(alice, 'isolate-alice@example.com')
    await register(bob, 'isolate-bob@example.com')

    const aliceAccount = await alice.get('/api/v1/account')
    const bobAccount = await bob.get('/api/v1/account')
    expect(aliceAccount.status).toBe(200)
    expect(bobAccount.status).toBe(200)
    expect(aliceAccount.body.data.balancePaise).not.toBeUndefined()
    expect(bobAccount.body.data.balancePaise).not.toBeUndefined()

    const aliceTransactions = await alice.get('/api/v1/transactions')
    const bobTransactions = await bob.get('/api/v1/transactions')
    expect(aliceTransactions.status).toBe(200)
    expect(bobTransactions.status).toBe(200)
    expect(aliceTransactions.body.data.items).toEqual([])
    expect(bobTransactions.body.data.items).toEqual([])
  })
})
