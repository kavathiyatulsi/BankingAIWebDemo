import type { Request, Response } from 'express'
import { ApiError } from '../errors.js'
import type { Repositories } from '../db/repositories.js'
import { deriveCsrfToken, hashToken, newOpaqueToken, safeHashEqual } from './crypto.js'

export const SESSION_COOKIE_NAME = 'simulated_bank_session'
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000

export interface AuthenticatedContext {
  userId: string
  email: string
  accountId: string
  tokenHash: string
  csrfHash: string
}

declare global {
  namespace Express {
    interface Request {
      authContext?: AuthenticatedContext
    }
  }
}

export function readSessionCookie(request: Request): string | undefined {
  const cookieHeader = request.headers.cookie
  if (!cookieHeader) return undefined

  for (const component of cookieHeader.split(';')) {
    const [name, ...valueParts] = component.trim().split('=')
    if (name === SESSION_COOKIE_NAME) {
      const value = valueParts.join('=')
      return value || undefined
    }
  }
  return undefined
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'strict' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_TTL_MS,
  }
}

export function issueSession(
  repositories: Repositories,
  request: Request,
  response: Response,
  userId: string,
): string {
  const previousToken = readSessionCookie(request)
  if (previousToken) repositories.deleteSession(hashToken(previousToken))

  const sessionToken = newOpaqueToken()
  const csrfToken = deriveCsrfToken(sessionToken)
  repositories.createSession(
    hashToken(sessionToken),
    hashToken(csrfToken),
    userId,
    Date.now() + SESSION_TTL_MS,
  )
  response.cookie(SESSION_COOKIE_NAME, sessionToken, sessionCookieOptions())
  return csrfToken
}

export function invalidateSession(repositories: Repositories, request: Request): void {
  const token = readSessionCookie(request)
  if (token) repositories.deleteSession(hashToken(token))
}

export function sessionMiddleware(repositories: Repositories) {
  return (request: Request, _response: Response, next: (error?: unknown) => void): void => {
    const token = readSessionCookie(request)
    if (!token || token.length > 128) {
      next(new ApiError(401, 'UNAUTHENTICATED', 'Authentication required.'))
      return
    }

    repositories.deleteExpiredSessions(Date.now())
    const tokenHash = hashToken(token)
    const session = repositories.findSession(tokenHash, Date.now())
    const user = session && repositories.findUserById(session.user_id)
    const account = user && repositories.findAccountByUserId(user.id)
    if (!session || !user || !account) {
      next(new ApiError(401, 'UNAUTHENTICATED', 'Authentication required.'))
      return
    }

    request.authContext = {
      userId: user.id,
      email: user.email,
      accountId: account.id,
      tokenHash,
      csrfHash: session.csrf_hash,
    }
    next()
  }
}

export function requireAuthContext(request: Request): AuthenticatedContext {
  if (!request.authContext) {
    throw new ApiError(401, 'UNAUTHENTICATED', 'Authentication required.')
  }
  return request.authContext
}

export function currentCsrfToken(request: Request): string | undefined {
  const token = readSessionCookie(request)
  return token ? deriveCsrfToken(token) : undefined
}

export function authenticatedCsrfGuard(repositories: Repositories) {
  return (request: Request, _response: Response, next: (error?: unknown) => void): void => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
      next()
      return
    }

    const path = request.path.replace(/\/+$/, '')
    if (path === '/api/v1/auth/register' || path === '/api/v1/auth/login') {
      next()
      return
    }

    const token = readSessionCookie(request)
    if (!token || token.length > 128) {
      next()
      return
    }
    const session = repositories.findSession(hashToken(token), Date.now())
    if (!session) {
      next()
      return
    }

    const csrfToken = request.get('X-CSRF-Token')
    if (!csrfToken || csrfToken.length > 256 || !safeHashEqual(hashToken(csrfToken), session.csrf_hash)) {
      next(new ApiError(403, 'CSRF_FAILED', 'A valid CSRF token is required.'))
      return
    }
    next()
  }
}
