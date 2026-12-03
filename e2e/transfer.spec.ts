import { expect, test } from '@playwright/test'

// Every LIST GAMES result counts down and transfers to Bond Bell & Co.
// Automation disables the countdown by default; ?transfer=on forces it here.
test('a finished game transfers to bondbellandco.com', async ({ page }) => {
  test.setTimeout(120_000)
  await page.route('https://bondbellandco.com/**', (r) =>
    r.fulfill({ body: '<h1>BOND BELL STUB</h1>', contentType: 'text/html' }),
  )
  await page.goto('./?stage=menu&transfer=on')
  await page.getByTestId('games').waitFor()
  await page.getByRole('button', { name: 'BLACK JACK', exact: true }).click()
  const xfer = page.getByTestId('transfer')
  // Always hitting busts the $100 bankroll within a few dozen hands.
  for (let i = 0; i < 600 && (await xfer.count()) === 0; i++) {
    await page.keyboard.press('h')
    await page.keyboard.press('n')
  }
  await expect(xfer).toBeVisible()
  await expect(page.locator('.gs-result-art img')).toHaveAttribute('src', /art\/games\/blackjack\.jpg$/)
  await expect(page.getByTestId('transfer-go')).toHaveAttribute('href', 'https://bondbellandco.com/')
  await page.waitForURL('https://bondbellandco.com/**', { timeout: 15_000 })
  await expect(page.locator('h1')).toHaveText('BOND BELL STUB')
})

test('CANCEL keeps the player on the result', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto('./?stage=menu&transfer=on')
  await page.getByTestId('games').waitFor()
  await page.getByRole('button', { name: 'BLACK JACK', exact: true }).click()
  const xfer = page.getByTestId('transfer')
  for (let i = 0; i < 600 && (await xfer.count()) === 0; i++) {
    await page.keyboard.press('h')
    await page.keyboard.press('n')
  }
  await page.getByTestId('transfer-cancel').click()
  await page.waitForTimeout(11_000)
  await expect(page.getByTestId('transfer-link')).toBeVisible()
  expect(page.url()).not.toContain('bondbellandco')
})

test('GLOBAL THERMONUCLEAR WAR keeps its ending, then transfers', async ({ page }) => {
  test.setTimeout(120_000)
  await page.route('https://bondbellandco.com/**', (r) =>
    r.fulfill({ body: '<h1>BOND BELL STUB</h1>', contentType: 'text/html' }),
  )
  await page.goto('./?stage=learn&transfer=on')
  // The film ending plays out in full first.
  await expect(page.getByText('THE ONLY WINNING MOVE IS NOT TO PLAY.')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText('HOW ABOUT A NICE GAME OF CHESS?')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByRole('button', { name: /SHALL WE PLAY A GAME/ })).toBeVisible()
  await expect(page.getByTestId('gtw-transfer')).toBeVisible()
  await page.waitForURL('https://bondbellandco.com/**', { timeout: 15_000 })
})
