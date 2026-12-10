import { expect, test, type Page } from '@playwright/test'

const bannerText =
  'Demo money only — balances and transactions are fictional. No real money or payment methods are used.'
const uniqueEmail = (label: string) => `${label}-${crypto.randomUUID()}@example.com`

async function register(page: Page, email: string, password = 'TestPassword123!') {
  await page.goto('/register')
  await page.getByRole('textbox', { name: 'Email address' }).fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
}

test('registration, login, empty dashboard, and persistent disclosure', async ({ page }) => {
  const email = uniqueEmail('browser-register')
  await register(page, email)
  await expect(page.getByText(bannerText)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  await expect(page.getByText('No activity yet')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Add demo funds' })).toBeVisible()

  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()

  await page.getByRole('textbox', { name: 'Email address' }).fill(email)
  await page.getByLabel('Password').fill('TestPassword123!')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
})

test('funding validates and updates the dashboard with a disclosed INR balance', async ({ page }) => {
  await register(page, uniqueEmail('browser-funding'))
  await page.getByRole('link', { name: 'Add demo funds' }).click()
  await expect(page.getByText(/This action adds fictional funds/i)).toBeVisible()

  await page.getByRole('textbox', { name: 'Amount' }).fill('1.001')
  await page.getByRole('button', { name: 'Add demo funds' }).click()
  await expect(page.getByText('Use no more than two decimal places.')).toBeVisible()

  await page.getByRole('textbox', { name: 'Amount' }).fill('1234.56')
  await page.getByRole('button', { name: 'Add demo funds' }).click()
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  await expect(page.locator('#balance-heading')).toHaveText('₹1,234.56')
})

test('transfer review performs no mutation until confirmation and announces success', async ({ page }) => {
  const senderEmail = uniqueEmail('browser-sender')
  const recipientEmail = uniqueEmail('browser-recipient')
  await register(page, senderEmail)
  await page.goto('/add-funds')
  await page.getByRole('textbox', { name: 'Amount' }).fill('5000.00')
  await page.getByRole('button', { name: 'Add demo funds' }).click()
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()

  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
  await register(page, recipientEmail)
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
  await page.goto('/login')
  await page.getByRole('textbox', { name: 'Email address' }).fill(senderEmail)
  await page.getByLabel('Password').fill('TestPassword123!')
  await page.getByRole('button', { name: 'Sign in' }).click()

  await page.getByRole('link', { name: 'Transfer' }).click()
  await page.getByRole('combobox', { name: 'Recipient email' }).fill(recipientEmail)
  await page.getByRole('textbox', { name: 'Amount' }).fill('500.25')
  await page.getByRole('button', { name: 'Review transfer' }).click()

  await expect(page.getByRole('heading', { name: 'Review transfer' })).toBeVisible()
  await expect(page.getByText(recipientEmail)).toBeVisible()
  await expect(page.getByText(/₹500\.25/)).toBeVisible()
  await expect(page.getByText(/fictional transfer/i)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Dashboard' })).not.toBeVisible()

  await page.getByRole('button', { name: 'Confirm demo transfer' }).click()
  await expect(page.getByRole('heading', { name: 'Demo transfer complete' })).toBeVisible()
  await expect(page.getByText(`₹500.25 sent to ${recipientEmail}.`)).toBeVisible()
})

test('invalid transfer feedback preserves details and exposes no real-money disclosure', async ({ page }) => {
  await register(page, uniqueEmail('browser-invalid'))
  await page.goto('/transfer')
  await page.getByRole('combobox', { name: 'Recipient email' }).fill('missing@example.com')
  await page.getByRole('textbox', { name: 'Amount' }).fill('1.001')
  await page.getByRole('button', { name: 'Review transfer' }).click()

  await expect(page.getByText('Use no more than two decimal places.')).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Recipient email' })).toHaveValue('missing@example.com')
  await expect(page.getByText(bannerText)).toBeVisible()
})

test('recipient autocomplete supports keyboard and pointer selection', async ({ page }) => {
  const senderEmail = uniqueEmail('suggest-owner')
  const suggestionPrefix = `s${crypto.randomUUID().replaceAll('-', '').slice(0, 10)}`
  const firstRecipient = `${suggestionPrefix}-alpha@example.com`
  const secondRecipient = `${suggestionPrefix}-beta@example.com`

  await register(page, senderEmail)
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
  await register(page, firstRecipient)
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
  await register(page, secondRecipient)
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
  await page.getByRole('textbox', { name: 'Email address' }).fill(senderEmail)
  await page.getByLabel('Password').fill('TestPassword123!')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  await page.getByRole('link', { name: 'Transfer' }).click()

  const recipientField = page.getByRole('combobox', { name: 'Recipient email' })
  const suggestionRequests: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('/api/v1/recipients/suggestions')) suggestionRequests.push(request.url())
  })
  await recipientField.fill('su')
  await page.waitForTimeout(400)
  expect(suggestionRequests).toHaveLength(0)

  await recipientField.fill(`${suggestionPrefix}-alpha`)
  const options = page.getByRole('listbox', { name: 'Matching demo accounts' })
  await expect(options.getByRole('option')).toHaveCount(1)
  expect(suggestionRequests).toHaveLength(1)
  await recipientField.press('ArrowDown')
  await recipientField.press('Enter')
  await expect(recipientField).toHaveValue(firstRecipient)

  await recipientField.fill(`${suggestionPrefix}-beta`)
  await expect(options.getByRole('option')).toHaveCount(1)
  await options.getByRole('option', { name: secondRecipient }).click()
  await expect(recipientField).toHaveValue(secondRecipient)
})

for (const viewport of [
  { name: 'small 360', width: 360, height: 800 },
  { name: 'tablet 768', width: 768, height: 1024 },
  { name: 'desktop 1024', width: 1024, height: 768 },
  { name: 'wide 1440', width: 1440, height: 900 },
  { name: 'resized 320', width: 320, height: 700 },
]) {
  test(`layout has no horizontal overflow at ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    await page.goto('/register')
    await expect(page.getByText(bannerText)).toBeVisible()
    await expect(page.locator('body')).toBeVisible()
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow).toBeLessThanOrEqual(0)
  })
}

test('keyboard login and route focus are accessible', async ({ page }) => {
  await page.goto('/login')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused()
  await page.keyboard.press('Enter')

  await page.getByRole('textbox', { name: 'Email address' }).focus()
  await page.keyboard.type('keyboard@example.com')
  await page.keyboard.press('Tab')
  await expect(page.getByLabel('Password')).toBeFocused()
  await page.keyboard.type('TestPassword123!')
  await page.keyboard.press('Enter')

  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
  await expect(page.getByText('Email or password is incorrect.')).toBeVisible()
})
