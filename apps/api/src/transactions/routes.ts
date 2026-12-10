import { Router } from 'express'
import { z } from 'zod'
import type { Repositories, TransactionRow } from '../db/repositories.js'
import { ApiError } from '../errors.js'
import { requireAuthContext, sessionMiddleware } from '../auth/session.js'
import { validate } from '../validation.js'

const cursorSchema = z.object({
  createdAt: z.string().datetime(),
  id: z.string().uuid(),
}).strict()

function decodeCursor(cursor: string | undefined): { createdAt: string; id: string } | undefined {
  if (!cursor) return undefined
  if (cursor.length > 512 || !/^[A-Za-z0-9_-]+$/.test(cursor)) {
    throw new ApiError(422, 'VALIDATION_ERROR', 'Request validation failed.')
  }
  try {
    return validate(cursorSchema, JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')))
  } catch (error) {
    if (error instanceof ApiError) throw error
    throw new ApiError(422, 'VALIDATION_ERROR', 'Request validation failed.')
  }
}

function mapTransaction(transaction: TransactionRow, accountId: string) {
  const isSender = transaction.sender_account_id === accountId
  return {
    id: transaction.id,
    type: transaction.type,
    amountPaise: transaction.amount_paise,
    status: transaction.status,
    createdAt: transaction.created_at,
    direction: isSender ? 'outgoing' : 'incoming',
    counterpartyEmail: transaction.type === 'demo_funding'
      ? null
      : isSender ? transaction.recipient_email : transaction.sender_email,
  }
}

export function transactionRouter(repositories: Repositories): Router {
  const router = Router()
  router.get('/', sessionMiddleware(repositories), (request, response) => {
    const auth = requireAuthContext(request)
    const rawLimit = request.query.limit
    let limit = 20
    if (rawLimit !== undefined) {
      if (typeof rawLimit !== 'string' || !/^\d+$/.test(rawLimit)) {
        throw new ApiError(422, 'VALIDATION_ERROR', 'Request validation failed.')
      }
      limit = Number(rawLimit)
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
        throw new ApiError(422, 'VALIDATION_ERROR', 'Request validation failed.')
      }
    }

    if (request.query.cursor !== undefined && typeof request.query.cursor !== 'string') {
      throw new ApiError(422, 'VALIDATION_ERROR', 'Request validation failed.')
    }
    const cursor = decodeCursor(typeof request.query.cursor === 'string' ? request.query.cursor : undefined)
    const rows = repositories.findVisibleTransactions(auth.accountId, limit + 1, cursor)
    const hasMore = rows.length > limit
    const page = hasMore ? rows.slice(0, limit) : rows
    const items = page.map((transaction) => mapTransaction(transaction, auth.accountId))
    const last = page.at(-1)
    const nextCursor = hasMore && last
      ? Buffer.from(JSON.stringify({ createdAt: last.created_at, id: last.id })).toString('base64url')
      : null
    response.json({ data: { items, nextCursor } })
  })
  return router
}
