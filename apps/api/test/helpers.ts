import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Express } from 'express'
import request from 'supertest'
import { expect } from 'vitest'
import { createApp } from '../src/app.js'

export interface TestApi {
  app: Express
  databasePath: string
  cleanup: () => void
}

type SuperAgentTest = ReturnType<typeof request.agent>

export function createTestApi(): TestApi {
  const directory = mkdtempSync(join(tmpdir(), 'simulated-bank-api-'))
  const databasePath = join(directory, 'test.sqlite')
  process.env.DATABASE_PATH = databasePath
  process.env.NODE_ENV = 'test'
  const appFactory = createApp as unknown as (options: { databasePath: string }) => Express
  const app = appFactory({ databasePath })

  return {
    app,
    databasePath,
    cleanup: () => rmSync(directory, { recursive: true, force: true }),
  }
}

export function testAgent(app: Express): SuperAgentTest {
  return request.agent(app)
}

export async function register(
  agent: SuperAgentTest,
  email: string,
  password = 'TestPassword123!',
) {
  return agent
    .post('/api/v1/auth/register')
    .set('Origin', 'http://localhost:5173')
    .send({ email, password })
}

export async function login(
  agent: SuperAgentTest,
  email: string,
  password = 'TestPassword123!',
) {
  return agent
    .post('/api/v1/auth/login')
    .set('Origin', 'http://localhost:5173')
    .send({ email, password })
}

export async function csrfToken(agent: SuperAgentTest): Promise<string> {
  const response = await agent.get('/api/v1/auth/csrf')
  expect(response.status).toBe(200)
  return response.body.data.csrfToken
}
