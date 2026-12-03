import { expect, test, type Page } from '@playwright/test'
import { generate, shortestPath, SIZES, START, exitOf, type MazeSize } from '../src/app/game/games/engines/falkens-maze'

// Every LIST GAMES entry, and GLOBAL THERMONUCLEAR WAR, played through the
// real UI to a finished game. Drivers use only what a player can do: keys,
// buttons, board clicks. Moves are legal by construction (the boards mark
// legal squares; card tiles disable illegal cards). Any page or console error
// fails the run. The transfer countdown is off under automation, so a result
// screen stays put.

test.describe.configure({ mode: 'parallel' })
test.skip(({ isMobile }) => isMobile, 'desktop drives every game; mobile.spec covers tap play')

function watchErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(`pageerror: ${String(e)}`))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`)
  })
  return errors
}

async function open(page: Page, label: string): Promise<void> {
  await page.goto('./?stage=menu')
  await page.getByTestId('games').waitFor()
  await page.getByRole('button', { name: label, exact: true }).click({ timeout: 30_000 })
}

const finished = async (page: Page): Promise<boolean> => (await page.getByTestId('transfer').count()) > 0

/** Repeat step() until the result (with its transfer block) is on screen. */
async function playOut(page: Page, step: () => Promise<void>, max = 3000): Promise<number> {
  for (let i = 0; i < max; i++) {
    if (await finished(page)) return i
    await step()
  }
  throw new Error(`no result after ${max} steps`)
}

const press = async (page: Page, ...keys: string[]): Promise<void> => {
  for (const k of keys) await page.keyboard.press(k)
}

/** Click the first enabled button matching selector (optionally random). Returns true if one was clicked. */
async function clickFirst(page: Page, selector: string, random = false): Promise<boolean> {
  return page.evaluate(
    ({ selector, random }) => {
      const els = [...document.querySelectorAll<HTMLButtonElement>(selector)].filter(
        (b) => !b.disabled && b.getAttribute('aria-disabled') !== 'true' && b.offsetParent !== null,
      )
      if (!els.length) return false
      const el = random ? els[Math.floor(Math.random() * els.length)]! : els[0]!
      el.click()
      return true
    },
    { selector, random },
  )
}

/** Board games: select one of my pieces (any cell that lights legal targets), then a random legal target. */
async function boardMove(page: Page, boardId: string): Promise<boolean> {
  return page.evaluate(async (boardId) => {
    const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0))
    const board = document.querySelector(`[data-testid="${boardId}"]`)
    if (!board) return false
    const promo = document.querySelector<HTMLButtonElement>('[data-testid="chess-promo"] button')
    if (promo) {
      promo.click()
      return true
    }
    // A capture chain in progress keeps its legal squares lit: continue it.
    let legal = board.querySelectorAll<HTMLElement>('.is-legal')
    if (legal.length) {
      legal[Math.floor(Math.random() * legal.length)]!.click()
      await tick()
      return true
    }
    const cells = [...board.querySelectorAll<HTMLElement>('[role="gridcell"]')].sort(() => Math.random() - 0.5)
    for (const c of cells) {
      c.click()
      await tick()
      legal = board.querySelectorAll<HTMLElement>('.is-legal')
      if (legal.length) {
        legal[Math.floor(Math.random() * legal.length)]!.click()
        await tick()
        return true
      }
    }
    return false
  }, boardId)
}

const games: Record<string, { label: string; timeout?: number; drive: (page: Page) => Promise<void> }> = {
  'falkens-maze': {
    label: 'FALKENS MAZE',
    drive: async (page) => {
      // Solve it for real: rebuild the maze from the seed on screen with the
      // game's own engine and walk the shortest route.
      const seedText = await page.locator('.gs-metric', { hasText: 'MAZE' }).locator('dd').innerText()
      const seed = Number(seedText.replace('#', ''))
      const sizeText = await page.getByTestId('maze-size').locator('[aria-pressed="true"], [aria-checked="true"]').first().innerText()
      const size = (Object.keys(SIZES) as MazeSize[]).find((k) => SIZES[k].label === sizeText.trim())
      expect(size, `maze size "${sizeText}"`).toBeTruthy()
      const maze = generate(seed, SIZES[size!].n)
      const path = shortestPath(maze, START, exitOf(maze))
      for (let i = 1; i < path.length; i++) {
        const [a, b] = [path[i - 1]!, path[i]!]
        await page.keyboard.press(b.c > a.c ? 'ArrowRight' : b.c < a.c ? 'ArrowLeft' : b.r > a.r ? 'ArrowDown' : 'ArrowUp')
      }
      await expect(page.getByTestId('maze-result')).toContainText('EXIT REACHED')
      await expect(page.getByTestId('maze-result')).toContainText('100%')
    },
  },
  blackjack: {
    label: 'BLACK JACK',
    drive: async (page) => {
      await playOut(page, () => press(page, 'h', 'n'))
      await expect(page.getByTestId('bj-outcome').filter({ hasText: 'SESSION OVER' })).toBeVisible()
    },
  },
  'gin-rummy': {
    label: 'GIN RUMMY',
    timeout: 600_000,
    drive: async (page) => {
      // Pass the upcard, draw stock, select a discard, knock if allowed, else discard; next hand.
      await playOut(page, () => press(page, 'p', 's', 'ArrowRight', 'k', 'x', 'n'), 20_000)
      await expect(page.getByTestId('gin-match-result')).toBeVisible()
    },
  },
  hearts: {
    label: 'HEARTS',
    timeout: 1_800_000,
    drive: async (page) => {
      // A match runs to 100 points over several hands with paced AI plays.
      await playOut(page, async () => {
        // Random enabled card: three distinct picks for the pass, any legal card in play.
        if (!(await clickFirst(page, '[data-testid="hearts-hand"] button', true))) await page.waitForTimeout(60)
        await press(page, 'p', 'n')
      }, 200_000)
      await expect(page.getByTestId('hearts-outcome')).toBeVisible()
    },
  },
  bridge: {
    label: 'BRIDGE',
    drive: async (page) => {
      await press(page, '1', 'n', 'b') // bid 1NT and confirm
      await playOut(page, async () => {
        // Declarer plays both North and South; only legal cards are enabled.
        if (!(await clickFirst(page, 'button[aria-label*=", from "]', true))) await page.waitForTimeout(50)
      })
      await expect(page.getByTestId('bridge-outcome')).toBeVisible()
    },
  },
  checkers: {
    label: 'CHECKERS',
    timeout: 600_000,
    drive: async (page) => {
      await playOut(page, async () => {
        if (!(await boardMove(page, 'checkers-board'))) await page.waitForTimeout(100)
      })
      await expect(page.getByTestId('checkers-result')).toBeVisible()
    },
  },
  chess: {
    label: 'CHESS',
    timeout: 600_000,
    drive: async (page) => {
      await playOut(page, async () => {
        if (!(await boardMove(page, 'chess-board'))) await page.waitForTimeout(100)
      })
      await expect(page.getByTestId('chess-result')).toBeVisible()
    },
  },
  poker: {
    label: 'POKER',
    timeout: 600_000,
    drive: async (page) => {
      // CLASSIC (the default) is a 10-hand match: draw without holding, next hand.
      const hands = await playOut(page, () => press(page, 'd', 'n'), 2_000)
      await expect(page.getByTestId('poker-match')).toBeVisible()
      await expect(page.getByTestId('poker-match')).toContainText('10 HANDS PLAYED')
      expect(hands).toBeGreaterThan(0)
    },
  },
  'fighter-combat': {
    label: 'FIGHTER COMBAT',
    drive: async (page) => {
      await playOut(page, async () => {
        if (!(await clickFirst(page, '[data-testid^="fc-act-"]', true))) await page.waitForTimeout(50)
      })
      await expect(page.getByTestId('fc-result')).toBeVisible()
    },
  },
  'guerrilla-engagement': {
    label: 'GUERRILLA ENGAGEMENT',
    drive: async (page) => {
      await playOut(page, async () => {
        if (!(await clickFirst(page, '[data-testid="ge-controls"] button', true))) await page.waitForTimeout(50)
      })
      await expect(page.getByTestId('ge-result')).toBeVisible()
    },
  },
  'desert-warfare': {
    label: 'DESERT WARFARE',
    drive: async (page) => {
      await playOut(page, async () => {
        if (!(await clickFirst(page, '[data-testid="dw-fire"]'))) await clickFirst(page, '[data-testid="dw-controls"] button', true)
      })
      await expect(page.getByTestId('dw-result')).toBeVisible()
    },
  },
  'air-to-ground': {
    label: 'AIR-TO-GROUND ACTIONS',
    drive: async (page) => {
      await playOut(page, async () => {
        await clickFirst(page, '[data-testid="target-list"] button')
        if (!(await clickFirst(page, '[data-testid="attack-low"], [data-testid="attack-high"]', true))) await page.waitForTimeout(50)
      })
      await expect(page.getByTestId('game-result')).toBeVisible()
    },
  },
  'theaterwide-tactical': {
    label: 'THEATERWIDE TACTICAL WARFARE',
    drive: async (page) => {
      await playOut(page, async () => {
        await clickFirst(page, '[data-testid="commit-all"]')
        if (!(await clickFirst(page, '[data-testid="resolve-turn"]'))) await page.waitForTimeout(50)
      })
      await expect(page.getByTestId('play-again')).toBeVisible()
    },
  },
  'theaterwide-biochem': {
    label: 'THEATERWIDE BIOTOXIC AND CHEMICAL WARFARE',
    drive: async (page) => {
      await playOut(page, async () => {
        if (!(await clickFirst(page, '[data-testid="execute-turn"]'))) await page.waitForTimeout(50)
      })
      await expect(page.getByTestId('play-again')).toBeVisible()
    },
  },
}

for (const [slug, g] of Object.entries(games)) {
  test(`plays to the end: ${g.label}`, async ({ page }) => {
    test.setTimeout(g.timeout ?? 240_000)
    const errors = watchErrors(page)
    await open(page, g.label)
    await page.getByTestId(`game-${slug}`).waitFor()
    await g.drive(page)
    await expect(page.getByTestId('transfer')).toBeVisible()
    await expect(page.locator('.gs-result-art img')).toHaveAttribute('src', new RegExp(`art/games/${slug}\\.jpg$`))
    expect(errors).toEqual([])
  })
}

test('plays to the end: POKER (QUICK DRAW session)', async ({ page }) => {
  test.setTimeout(600_000)
  const errors = watchErrors(page)
  await open(page, 'POKER')
  await page.getByTestId('game-poker').waitFor()
  await page.getByTestId('poker-mode').getByRole('button', { name: 'QUICK DRAW' }).click()
  // Draw without holding, check, fold to any bet: the bankroll bleeds out.
  await playOut(page, () => press(page, 'd', 'c', 'f', 'n'), 20_000)
  await expect(page.getByTestId('poker-session')).toBeVisible()
  await expect(page.getByTestId('transfer')).toBeVisible()
  expect(errors).toEqual([])
})

test('plays to the end: GLOBAL THERMONUCLEAR WAR, then the ending and transfer', async ({ page }) => {
  test.setTimeout(600_000)
  const errors = watchErrors(page)
  await open(page, 'GLOBAL THERMONUCLEAR WAR')
  await page.getByRole('button', { name: /LET US PLAY GLOBAL THERMONUCLEAR WAR/ }).click({ timeout: 30_000 })
  await page.getByRole('button', { name: /UNITED STATES/ }).first().click({ timeout: 30_000 })
  await page.getByTestId('gtw').waitFor()
  const over = page.getByTestId('gtw-over')
  for (let i = 0; i < 4000 && (await over.count()) === 0; i++) {
    const endQ = page.getByTestId('gtw-end-quarter')
    const full = page.getByRole('button', { name: 'FULL RESPONSE' })
    // Short timeouts: the GAME OVER modal can land between two clicks.
    const tap = (l: ReturnType<Page['getByRole']>) => l.click({ timeout: 2000 }).catch(() => {})
    if (await endQ.count()) await tap(endQ)
    else if (await full.count()) {
      await tap(full)
      await tap(page.getByRole('button', { name: 'CONFIRM' }))
      const fast = page.getByRole('button', { name: '4X' })
      if (await fast.count()) await tap(fast)
    } else await page.waitForTimeout(250)
  }
  await expect(over).toBeVisible()
  await expect(over).toContainText('WINNER: NONE')
  await over.getByRole('button', { name: /CONTINUE/ }).click()
  await expect(page.getByText('THE ONLY WINNING MOVE IS NOT TO PLAY.')).toBeVisible({ timeout: 60_000 })
  await expect(page.getByText('HOW ABOUT A NICE GAME OF CHESS?')).toBeVisible({ timeout: 60_000 })
  await expect(page.getByTestId('gtw-transfer')).toBeVisible()
  await expect(page.getByRole('button', { name: /SHALL WE PLAY A GAME/ })).toBeVisible()
  expect(errors).toEqual([])
})
