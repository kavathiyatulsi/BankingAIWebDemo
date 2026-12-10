import { createHash, createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'

const KEY_LENGTH = 64
const SCRYPT_N = 32_768
const SCRYPT_R = 8
const SCRYPT_P = 1
const SCRYPT_MAXMEM = 128 * 1024 * 1024

function deriveKey(password: string, salt: Buffer, cost = SCRYPT_N): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, KEY_LENGTH, {
      N: cost,
      r: SCRYPT_R,
      p: SCRYPT_P,
      maxmem: SCRYPT_MAXMEM,
    }, (error, key) => {
      if (error) reject(error)
      else resolve(key as Buffer)
    })
  })
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const key = await deriveKey(password, salt)
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString('hex')}$${key.toString('hex')}`
}

export async function verifyPassword(password: string, encoded: string | undefined): Promise<boolean> {
  const parts = encoded?.split('$')
  if (!parts || parts.length !== 6 || parts[0] !== 'scrypt' || Number(parts[1]) !== SCRYPT_N
    || Number(parts[2]) !== SCRYPT_R || Number(parts[3]) !== SCRYPT_P
    || !/^[\da-f]{32}$/i.test(parts[4] ?? '') || !/^[\da-f]{128}$/i.test(parts[5] ?? '')) {
    await deriveKey(password, Buffer.alloc(16))
    return false
  }

  const expected = Buffer.from(parts[5]!, 'hex')
  const actual = await deriveKey(password, Buffer.from(parts[4]!, 'hex'))
  return timingSafeEqual(actual, expected)
}

export function newOpaqueToken(): string {
  return randomBytes(32).toString('base64url')
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex')
}

export function deriveCsrfToken(sessionToken: string): string {
  return createHmac('sha256', sessionToken).update('simulated-bank-csrf-v1').digest('base64url')
}

export function safeHashEqual(actualHash: string, expectedHash: string): boolean {
  const actual = Buffer.from(actualHash, 'hex')
  const expected = Buffer.from(expectedHash, 'hex')
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}
