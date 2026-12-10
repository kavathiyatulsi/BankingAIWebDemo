import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Express } from 'express'
import { createTestApi, register, testAgent } from './helpers.js'

describe('recipient email suggestions', () => {
  let api: ReturnType<typeof createTestApi>
  let app: Express

  beforeAll(() => {
    api = createTestApi()
    app = api.app
  })

  afterAll(() => api.cleanup())

  it('requires an authenticated session', async () => {
    const response = await testAgent(app).get('/api/v1/recipients/suggestions?prefix=demo')
    expect(response.status).toBe(401)
  })

  it('returns at most five matching emails and excludes the current user', async () => {
    const sender = testAgent(app)
    await register(sender, 'suggest-sender@example.com')

    const accounts = [
      'suggest-alice@example.com',
      'suggest-bob@example.com',
      'suggest-carol@example.com',
      'suggest-dan@example.com',
      'suggest-eve@example.com',
      'suggest-frank@example.com',
    ]
    for (const email of accounts) await register(testAgent(app), email)

    const response = await sender.get('/api/v1/recipients/suggestions?prefix=SUGGEST-')
    expect(response.status).toBe(200)
    expect(response.body.data.suggestions).toEqual([
      { email: 'suggest-alice@example.com' },
      { email: 'suggest-bob@example.com' },
      { email: 'suggest-carol@example.com' },
      { email: 'suggest-dan@example.com' },
      { email: 'suggest-eve@example.com' },
    ])
    expect(response.body.data.suggestions).not.toContainEqual({ email: 'suggest-sender@example.com' })
  })

  it('rejects short prefixes and treats SQL wildcard characters literally', async () => {
    const sender = testAgent(app)
    await register(sender, 'search-owner@example.com')
    await register(testAgent(app), 'search-match@example.com')

    const short = await sender.get('/api/v1/recipients/suggestions?prefix=se')
    expect(short.status).toBe(422)

    const wildcard = await sender.get('/api/v1/recipients/suggestions?prefix=sea%')
    expect(wildcard.status).toBe(200)
    expect(wildcard.body.data.suggestions).toEqual([])
  })
})
