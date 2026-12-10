import { z } from 'zod'
import { ApiError } from './errors.js'

export const emailSchema = z.string().trim().email().max(254).transform((email) => email.toLowerCase())

export const credentialsSchema = z.object({
  email: emailSchema,
  password: z.string().min(12).max(128),
}).strict()

export const amountSchema = z.number().int().safe().min(1).max(10_000_000)

export const fundsSchema = z.object({
  amountPaise: amountSchema,
}).strict()

export const transferSchema = z.object({
  recipientEmail: emailSchema,
  amountPaise: amountSchema,
}).strict()

export function validate<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input)
  if (!result.success) {
    throw new ApiError(
      422,
      'VALIDATION_ERROR',
      'Request validation failed.',
      result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    )
  }
  return result.data
}
