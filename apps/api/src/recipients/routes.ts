import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { z } from 'zod'
import { requireAuthContext, sessionMiddleware } from '../auth/session.js'
import type { Repositories } from '../db/repositories.js'
import { validate } from '../validation.js'

const prefixSchema = z.string().trim().min(3).max(254).transform((prefix) => prefix.toLowerCase())

function createSuggestionsLimiter() {
  return rateLimit({
    windowMs: 60_000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'test',
    handler: (_request, response) => {
      response.status(429).json({
        error: { code: 'RATE_LIMITED', message: 'Too many recipient searches. Try again shortly.' },
      })
    },
  })
}

export function recipientRouter(repositories: Repositories): Router {
  const router = Router()
  router.get('/suggestions', createSuggestionsLimiter(), sessionMiddleware(repositories), (request, response) => {
    const auth = requireAuthContext(request)
    const prefix = validate(prefixSchema, request.query.prefix)
    const suggestions = repositories.findRecipientSuggestions(prefix, auth.userId)
    response.json({ data: { suggestions } })
  })
  return router
}
