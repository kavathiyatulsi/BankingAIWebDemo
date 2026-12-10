import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import type { Repositories } from '../db/repositories.js'
import { ApiError } from '../errors.js'
import { credentialsSchema, validate } from '../validation.js'
import { hashPassword, hashToken, safeHashEqual, verifyPassword } from './crypto.js'
import {
  currentCsrfToken,
  invalidateSession,
  issueSession,
  requireAuthContext,
  sessionMiddleware,
  SESSION_COOKIE_NAME,
} from './session.js'

const COOKIE_CLEAR_OPTIONS = {
  httpOnly: true,
  sameSite: 'strict' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
}

function publicUser(user: { id: string; email: string; created_at: string }) {
  return { id: user.id, email: user.email, createdAt: user.created_at }
}

function createAuthLimiter() {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'test',
    handler: (_request, response) => {
      response.status(429).json({
        error: { code: 'RATE_LIMITED', message: 'Too many authentication attempts. Try again later.' },
      })
    },
  })
}

export function authRouter(repositories: Repositories): Router {
  const router = Router()
  const limiter = createAuthLimiter()

  router.post('/register', limiter, async (request, response) => {
    const input = validate(credentialsSchema, request.body)
    const passwordHash = await hashPassword(input.password)
    let created: ReturnType<Repositories['createUserAndAccount']>
    try {
      created = repositories.createUserAndAccount(input.email, passwordHash)
    } catch (error) {
      if ((error as { code?: string })?.code === 'SQLITE_CONSTRAINT_UNIQUE') {
        throw new ApiError(409, 'EMAIL_IN_USE', 'An account with this email already exists.')
      }
      throw error
    }

    issueSession(repositories, request, response, created.user.id)
    response.status(201).json({
      data: {
        user: publicUser(created.user),
        account: { balancePaise: created.account.balance_paise },
      },
    })
  })

  router.post('/login', limiter, async (request, response) => {
    const input = validate(credentialsSchema, request.body)
    const user = repositories.findUserByEmail(input.email)
    const validPassword = await verifyPassword(input.password, user?.password_hash)
    if (!user || !validPassword) {
      throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.')
    }

    issueSession(repositories, request, response, user.id)
    response.json({ data: { user: publicUser(user) } })
  })

  router.post('/logout', sessionMiddleware(repositories), (request, response) => {
    invalidateSession(repositories, request)
    response.clearCookie(SESSION_COOKIE_NAME, COOKIE_CLEAR_OPTIONS)
    response.status(204).end()
  })

  router.get('/me', sessionMiddleware(repositories), (request, response) => {
    const auth = requireAuthContext(request)
    const user = repositories.findUserById(auth.userId)
    if (!user) throw new ApiError(401, 'UNAUTHENTICATED', 'Authentication required.')
    response.json({ data: publicUser(user) })
  })

  router.get('/csrf', sessionMiddleware(repositories), (request, response) => {
    const auth = requireAuthContext(request)
    const token = currentCsrfToken(request)
    if (!token || !safeHashEqual(hashToken(token), auth.csrfHash)) {
      throw new ApiError(401, 'UNAUTHENTICATED', 'Authentication required.')
    }
    response.json({ data: { csrfToken: token } })
  })

  return router
}
