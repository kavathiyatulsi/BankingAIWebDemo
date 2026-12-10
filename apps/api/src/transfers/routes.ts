import { createHash, randomUUID } from 'node:crypto'
import { Router } from 'express'
import { z } from 'zod'
import type { Repositories } from '../db/repositories.js'
import { requireAuthContext, sessionMiddleware } from '../auth/session.js'
import { ApiError } from '../errors.js'
import { transferSchema, validate } from '../validation.js'

const idempotencyKeySchema = z.string().trim().min(1).max(128).regex(/^[A-Za-z0-9._:@-]+$/)

function payloadHash(payload: { recipientEmail: string; amountPaise: number }): string {
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex')
}

export function transferRouter(repositories: Repositories): Router {
  const router = Router()
  router.post('/', sessionMiddleware(repositories), (request, response) => {
    const auth = requireAuthContext(request)
    const payload = validate(transferSchema, request.body)
    const idempotencyKey = validate(idempotencyKeySchema, request.get('Idempotency-Key'))
    const hash = payloadHash(payload)
    const operation = repositories.database.transaction(() => {
      const previous = repositories.findIdempotency(auth.accountId, idempotencyKey)
      if (previous) {
        if (previous.payload_hash !== hash) {
          throw new ApiError(409, 'IDEMPOTENCY_KEY_REUSED', 'Idempotency key was already used with a different request.')
        }
        return JSON.parse(previous.response_json) as { data: unknown }
      }

      const recipient = repositories.findUserByEmail(payload.recipientEmail)
      if (!recipient) throw new ApiError(404, 'RECIPIENT_NOT_FOUND', 'Recipient account was not found.')
      const recipientAccount = repositories.findAccountByUserId(recipient.id)
      if (!recipientAccount) throw new ApiError(404, 'RECIPIENT_NOT_FOUND', 'Recipient account was not found.')
      if (recipientAccount.id === auth.accountId) {
        throw new ApiError(422, 'SELF_TRANSFER', 'You cannot transfer funds to your own account.')
      }

      const senderBalancePaise = repositories.updateBalance(auth.accountId, payload.amountPaise, 'debit')
      if (senderBalancePaise < 0) {
        throw new ApiError(422, 'INSUFFICIENT_FUNDS', 'There are not enough demo funds to complete this transfer.')
      }

      const recipientBalancePaise = repositories.updateBalance(recipientAccount.id, payload.amountPaise, 'credit')
      if (recipientBalancePaise < 0) {
        throw new ApiError(422, 'BALANCE_LIMIT_EXCEEDED', 'The recipient account balance cannot be increased further.')
      }

      const transaction = repositories.createTransaction({
        type: 'transfer',
        amountPaise: payload.amountPaise,
        senderAccountId: auth.accountId,
        recipientAccountId: recipientAccount.id,
        reference: idempotencyKey,
      })
      const result = {
        data: {
          senderBalancePaise,
          recipientBalancePaise,
          transaction: {
            id: transaction.id,
            type: transaction.type,
            amountPaise: transaction.amount_paise,
            status: transaction.status,
            createdAt: transaction.created_at,
            recipientEmail: recipient.email,
          },
        },
      }
      repositories.saveIdempotency(
        auth.accountId,
        idempotencyKey,
        hash,
        JSON.stringify(result),
        transaction.created_at,
      )
      return result
    })

    response.json(operation.immediate())
  })
  return router
}
