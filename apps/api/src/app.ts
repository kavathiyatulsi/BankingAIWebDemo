import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import Database from 'better-sqlite3'
import express, { type RequestHandler } from 'express'
import helmet from 'helmet'
import { authRouter } from './auth/routes.js'
import { authenticatedCsrfGuard } from './auth/session.js'
import { accountRouter } from './accounts/routes.js'
import { Repositories } from './db/repositories.js'
import { ApiError, errorHandler, notFoundHandler } from './errors.js'
import { fundsRouter } from './funds/routes.js'
import { recipientRouter } from './recipients/routes.js'
import { transactionRouter } from './transactions/routes.js'
import { transferRouter } from './transfers/routes.js'

export interface AppOptions {
  databasePath?: string
}

function originGuard(allowedOrigin: string): RequestHandler {
  return (request, _response, next) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method) && request.get('Origin') !== allowedOrigin) {
      next(new ApiError(403, 'ORIGIN_REJECTED', 'A valid same-origin request is required.'))
      return
    }
    next()
  }
}

function configuredOrigin(): string {
  const candidate = process.env.FRONTEND_ORIGIN || process.env.APP_ORIGIN || 'http://localhost:5173'
  try {
    return new URL(candidate).origin
  } catch {
    throw new Error('FRONTEND_ORIGIN must be a valid origin URL.')
  }
}

export function createApp(options: AppOptions = {}) {
  const app = express()
  const databasePath = options.databasePath
    ?? process.env.DATABASE_PATH
    ?? resolve(process.cwd(), 'data', 'simulated-bank.sqlite')
  mkdirSync(dirname(resolve(databasePath)), { recursive: true })
  const database = new Database(resolve(databasePath))
  const repositories = new Repositories(database)

  app.disable('x-powered-by')
  app.use(helmet())
  app.use(originGuard(configuredOrigin()))
  app.use(authenticatedCsrfGuard(repositories))
  app.use(express.json({ limit: '16kb', strict: true }))

  app.get('/api/health', (_request, response) => {
    response.json({ status: 'ok' })
  })

  app.use('/api/v1/auth', authRouter(repositories))
  app.use('/api/v1/account', accountRouter(repositories))
  app.use('/api/v1/recipients', recipientRouter(repositories))
  app.use('/api/v1/transactions', transactionRouter(repositories))
  app.use('/api/v1/funds', fundsRouter(repositories))
  app.use('/api/v1/transfers', transferRouter(repositories))
  app.use(notFoundHandler())
  app.use(errorHandler())

  app.locals.closeDatabase = () => database.close()
  return app
}
