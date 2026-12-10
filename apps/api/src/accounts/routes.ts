import { Router } from 'express'
import type { Repositories } from '../db/repositories.js'
import { ApiError } from '../errors.js'
import { requireAuthContext, sessionMiddleware } from '../auth/session.js'

export function accountRouter(repositories: Repositories): Router {
  const router = Router()
  router.get('/', sessionMiddleware(repositories), (request, response) => {
    const auth = requireAuthContext(request)
    const account = repositories.findAccountById(auth.accountId)
    if (!account) throw new ApiError(404, 'ACCOUNT_NOT_FOUND', 'Account was not found.')
    response.json({ data: { balancePaise: account.balance_paise } })
  })
  return router
}
