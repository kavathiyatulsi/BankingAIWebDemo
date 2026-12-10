const MAX_OPERATION_PAISE = 10_000_000

export function parseAmountToPaise(amount: string): number {
  if (!/^\d+(?:\.\d{1,2})?$/.test(amount)) {
    throw new Error('Amount must be a positive number with at most two decimal places.')
  }

  const [whole, fraction = ''] = amount.split('.')
  const paise = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
  if (!Number.isSafeInteger(paise) || paise < 1 || paise > MAX_OPERATION_PAISE) {
    throw new Error('Amount must be between ₹0.01 and ₹100,000.00.')
  }
  return paise
}
