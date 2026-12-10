import { describe, expect, it } from 'vitest'
import { parseAmountToPaise } from '../src/money.js'

describe('paise parsing and limits', () => {
  it.each([
    ['0.01', 1],
    ['12.34', 1234],
    ['100000.00', 10_000_000],
  ])('parses %s into integer paise', (text, expected) => {
    expect(parseAmountToPaise(text)).toBe(expected)
  })

  it.each(['', '0', '-1', 'abc', '1.001', '100000.01', '1e3'])(
    'rejects invalid amount %s',
    (text) => {
      expect(() => parseAmountToPaise(text)).toThrow()
    },
  )
})

