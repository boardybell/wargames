import { expect, test } from '@playwright/test'

// A typed prompt must type once. Finishing re-renders the screen to show its
// options; that must not restart the typing (it used to retype the block).
for (const [stage, line] of [
  ['side', 'WHICH SIDE DO YOU WANT?'],
  ['chess', "WOULDN'T YOU PREFER A GOOD GAME OF CHESS?"],
] as const) {
  test(`${stage}: prompt types once and stays`, async ({ page }) => {
    test.setTimeout(60_000)
    await page.goto(`./?stage=${stage}`)
    const out = page.locator('.wg-out')
    await expect(out).toContainText(line, { timeout: 20_000 })
    await expect(page.locator('.wg-opts')).toBeVisible()
    // Sample for 2.5 s: the full line must never disappear (no wipe and retype).
    for (let i = 0; i < 10; i++) {
      await page.waitForTimeout(250)
      await expect(out).toContainText(line, { timeout: 50 })
    }
  })
}
