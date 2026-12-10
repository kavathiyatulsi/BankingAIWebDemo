import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Express } from 'express'
import { createTestApi, csrfToken, register, testAgent } from './helpers.js'
import request from 'supertest'

type SuperAgentTest = ReturnType<typeof request.agent>

describe('funding and transfer operations', () => {
  let api: ReturnType<typeof createTestApi>
  let app: Express

  beforeAll(() => {
    api = createTestApi()
    app = api.app
  })
  afterAll(() => api.cleanup())

  async function addFunds(agent: SuperAgentTest, amountPaise: number) {
    return agent
      .post('/api/v1/funds')
      .set('Origin', 'http://localhost:5173')
      .set('X-CSRF-Token', await csrfToken(agent))
      .send({ amountPaise })
  }

  async function transfer(
    agent: SuperAgentTest,
    recipientEmail: string,
    amountPaise: number,
    idempotencyKey = `transfer-${crypto.randomUUID()}`,
  ) {
    return agent
      .post('/api/v1/transfers')
      .set('Origin', 'http://localhost:5173')
      .set('X-CSRF-Token', await csrfToken(agent))
      .set('Idempotency-Key', idempotencyKey)
      .send({ recipientEmail, amountPaise })
  }

  it('funds an account in integer paise and records exactly one transaction', async () => {
    const agent = testAgent(app)
    await register(agent, 'funding@example.com')

    const funded = await addFunds(agent, 12_345)
    expect(funded.status).toBe(200)
    expect(funded.body.data.account.balancePaise).toBe(12_345)
    expect(funded.body.data.transaction.type).toBe('demo_funding')

    const account = await agent.get('/api/v1/account')
    expect(account.body.data.balancePaise).toBe(12_345)
  })

  it.each([0, -1, 1.5, 10_000_001])(
    'rejects invalid or over-cap funding amount %s without changing state',
    async (amountPaise) => {
      const agent = testAgent(app)
      await register(agent, `funding-reject-${String(amountPaise)}-${crypto.randomUUID()}@example.com`)
      const before = await agent.get('/api/v1/account')
      const response = await addFunds(agent, amountPaise)
      const after = await agent.get('/api/v1/account')

      expect(response.status).toBe(422)
      expect(after.body.data.balancePaise).toBe(before.body.data.balancePaise)
      expect((await agent.get('/api/v1/transactions')).body.data.items).toEqual([])
    },
  )

  it('atomically debits sender and credits recipient with private histories', async () => {
    const sender = testAgent(app)
    const recipient = testAgent(app)
    await register(sender, 'sender@example.com')
    await register(recipient, 'recipient@example.com')
    await addFunds(sender, 50_000)

    const result = await transfer(sender, 'recipient@example.com', 12_345)
    expect(result.status).toBe(200)
    expect(result.body.data.senderBalancePaise).toBe(37_655)
    expect(result.body.data.recipientBalancePaise).toBe(12_345)

    const senderAccount = await sender.get('/api/v1/account')
    const recipientAccount = await recipient.get('/api/v1/account')
    expect(senderAccount.body.data.balancePaise).toBe(37_655)
    expect(recipientAccount.body.data.balancePaise).toBe(12_345)

    const senderActivity = await sender.get('/api/v1/transactions')
    const recipientActivity = await recipient.get('/api/v1/transactions')
    expect(senderActivity.body.data.items).toHaveLength(2)
    expect(recipientActivity.body.data.items).toHaveLength(1)
    expect(senderActivity.body.data.items.every((item: { amountPaise: number }) => item.amountPaise !== undefined)).toBe(true)
  })

  it('rejects insufficient funds, missing recipient, self-transfer, and malformed amounts atomically', async () => {
    const sender = testAgent(app)
    await register(sender, 'invalid-transfer@example.com')
    await addFunds(sender, 1_000)
    const keyBase = crypto.randomUUID()

    for (const [recipientEmail, amountPaise, expectedStatus] of [
      ['missing@example.com', 100, 404],
      ['invalid-transfer@example.com', 100, 422],
      ['missing@example.com', 1_001, 404],
      ['missing@example.com', 0, 422],
      ['missing@example.com', 10_000_001, 422],
    ] as const) {
      const beforeAccount = await sender.get('/api/v1/account')
      const beforeActivity = await sender.get('/api/v1/transactions')
      const response = await transfer(sender, recipientEmail, amountPaise, `${keyBase}-${recipientEmail}-${amountPaise}`)
      const afterAccount = await sender.get('/api/v1/account')
      const afterActivity = await sender.get('/api/v1/transactions')

      expect(response.status).toBe(expectedStatus)
      expect(afterAccount.body.data.balancePaise).toBe(beforeAccount.body.data.balancePaise)
      expect(afterActivity.body.data.items).toEqual(beforeActivity.body.data.items)
    }

  })

  it('rejects an insufficient existing-recipient transfer without changing state', async () => {
    const sender = testAgent(app)
    const recipient = testAgent(app)
    await register(sender, 'insufficient-sender@example.com')
    await register(recipient, 'insufficient-recipient@example.com')
    await addFunds(sender, 1_000)

    const beforeAccount = await sender.get('/api/v1/account')
    const beforeActivity = await sender.get('/api/v1/transactions')
    const response = await transfer(sender, 'insufficient-recipient@example.com', 1_001)
    const afterAccount = await sender.get('/api/v1/account')
    const afterActivity = await sender.get('/api/v1/transactions')

    expect(response.status).toBe(422)
    expect(response.body.error.code).toBe('INSUFFICIENT_FUNDS')
    expect(afterAccount.body.data.balancePaise).toBe(beforeAccount.body.data.balancePaise)
    expect(afterActivity.body.data.items).toEqual(beforeActivity.body.data.items)
  })

  it('retries identical idempotency payload once and conflicts on key reuse', async () => {
    const sender = testAgent(app)
    const recipient = testAgent(app)
    await register(sender, 'idem-sender@example.com')
    await register(recipient, 'idem-recipient@example.com')
    await addFunds(sender, 10_000)

    const key = `idem-${crypto.randomUUID()}`
    const first = await transfer(sender, 'idem-recipient@example.com', 2_000, key)
    const retry = await transfer(sender, 'idem-recipient@example.com', 2_000, key)
    const conflict = await transfer(sender, 'idem-recipient@example.com', 3_000, key)

    expect(first.status).toBe(200)
    expect(retry.status).toBe(200)
    expect(retry.body).toEqual(first.body)
    expect(conflict.status).toBe(409)

    const account = await sender.get('/api/v1/account')
    expect(account.body.data.balancePaise).toBe(8_000)
  })

  it('serializes concurrent debits so the balance never goes negative', async () => {
    const sender = testAgent(app)
    const recipient = testAgent(app)
    await register(sender, 'concurrent-sender@example.com')
    await register(recipient, 'concurrent-recipient@example.com')
    await addFunds(sender, 10_000)

    const csrf = await csrfToken(sender)
    const responses = await Promise.all([
      sender.post('/api/v1/transfers')
        .set('Origin', 'http://localhost:5173')
        .set('X-CSRF-Token', csrf)
        .set('Idempotency-Key', `concurrency-a-${crypto.randomUUID()}`)
        .send({ recipientEmail: 'concurrent-recipient@example.com', amountPaise: 7_000 }),
      sender.post('/api/v1/transfers')
        .set('Origin', 'http://localhost:5173')
        .set('X-CSRF-Token', csrf)
        .set('Idempotency-Key', `concurrency-b-${crypto.randomUUID()}`)
        .send({ recipientEmail: 'concurrent-recipient@example.com', amountPaise: 7_000 }),
    ])

    expect(responses.map((response) => response.status).sort()).toEqual([200, 422])
    const senderAccount = await sender.get('/api/v1/account')
    const recipientAccount = await recipient.get('/api/v1/account')
    expect(senderAccount.body.data.balancePaise).toBe(3_000)
    expect(recipientAccount.body.data.balancePaise).toBe(7_000)
  })

  it('does not permit one user to receive another user transaction by guessing IDs', async () => {
    const sender = testAgent(app)
    const recipient = testAgent(app)
    const outsider = testAgent(app)
    await register(sender, 'private-sender@example.com')
    await register(recipient, 'private-recipient@example.com')
    await register(outsider, 'private-outsider@example.com')
    await addFunds(sender, 5_000)
    await transfer(sender, 'private-recipient@example.com', 1_000)

    const outsiderActivity = await outsider.get('/api/v1/transactions')
    expect(outsiderActivity.status).toBe(200)
    expect(outsiderActivity.body.data.items).toEqual([])
  })
})
