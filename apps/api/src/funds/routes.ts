import { Router } from 'express'
import type { Repositories } from '../db/repositories.js'
import { requireAuthContext, sessionMiddleware } from '../auth/session.js'
import { ApiError } from '../errors.js'
import { fundsSchema, validate } from '../validation.js'

export function fundsRouter(repositories: Repositories): Router {
  const router = Router()
  router.post('/', sessionMiddleware(repositories), (request, response) => {
    const auth = requireAuthContext(request)
    const { amountPaise } = validate(fundsSchema, request.body)
    const operation = repositories.database.transaction(() => {
      const balancePaise = repositories.updateBalance(auth.accountId, amountPaise, 'credit')
      if (balancePaise < 0) {
        throw new ApiError(422, 'BALANCE_LIMIT_EXCEEDED', 'The account balance cannot be increased further.')
      }
      const transaction = repositories.createTransaction({
        type: 'demo_funding',
        amountPaise,
        senderAccountId: null,
        recipientAccountId: auth.accountId,
      })
      return {
        data: {
          account: { balancePaise },
          transaction: {
            id: transaction.id,
            type: transaction.type,
            amountPaise: transaction.amount_paise,
            status: transaction.status,
            createdAt: transaction.created_at,
          },
        },
      }
    })
    response.json(operation.immediate())
  })
  return router
}
