import { afterEach, describe, expect, it, vi } from 'vitest'
import { secureInt } from '@app/game/games/hooks'
import { shuffledDeck as pokerDeck } from '@app/game/games/engines/poker'
import { shuffledDeck as ginDeck, deal as ginDeal } from '@app/game/games/engines/gin-rummy'
import { deal as bridgeDeal } from '@app/game/games/engines/bridge'
import { deal as heartsDeal, newMatch } from '@app/game/games/engines/hearts'

const key = (c: { rank: string | number; suit: string }): string => `${c.rank}${c.suit}`

describe('card shuffles use a cryptographic source', () => {
  afterEach(() => vi.restoreAllMocks())

  it('secureInt stays in range and rejects bad input', () => {
    for (let i = 0; i < 2000; i++) {
      const v = secureInt(7)
      expect(v).toBeGreaterThanOrEqual(0)
      expect(v).toBeLessThan(7)
      expect(Number.isInteger(v)).toBe(true)
    }
    expect(() => secureInt(0)).toThrow()
    expect(() => secureInt(1.5)).toThrow()
  })

  it('secureInt is roughly uniform', () => {
    const counts = new Array(6).fill(0)
    const N = 60_000
    for (let i = 0; i < N; i++) counts[secureInt(6)]++
    for (const c of counts) expect(Math.abs(c - N / 6)).toBeLessThan(N / 6 * 0.06)
  })

  it('every live deal is a full 52-card permutation', () => {
    const p = pokerDeck(secureInt)
    expect(new Set(p.map(key)).size).toBe(52)
    expect(new Set(ginDeck(secureInt).map(key)).size).toBe(52)
    const b = bridgeDeal(secureInt)
    expect(new Set(Object.values(b).flat().map(key)).size).toBe(52)
    const h = heartsDeal(secureInt)
    expect(h.every((x) => x.length === 13)).toBe(true)
    expect(new Set(h.flat().map(key)).size).toBe(52)
    const g = ginDeal(secureInt, 'WOPR')
    expect(g.hands.YOU.length + g.hands.WOPR.length + g.stock.length + g.discard.length).toBe(52)
  })

  it('live decks differ every time and the top card is uniform', () => {
    const N = 2000
    const seen = new Set<string>()
    const top = new Map<string, number>()
    for (let i = 0; i < N; i++) {
      const d = pokerDeck(secureInt)
      seen.add(d.map(key).join(','))
      top.set(key(d[0]!), (top.get(key(d[0]!)) ?? 0) + 1)
    }
    expect(seen.size).toBe(N)
    expect(top.size).toBe(52)
    // expected ~38.5 per card; allow generous slack, catches a stuck or biased shuffle
    for (const n of top.values()) expect(n).toBeLessThan(90)
  })

  it('seeded deals stay repeatable for tests and fixtures', () => {
    expect(pokerDeck(42).map(key)).toEqual(pokerDeck(42).map(key))
    expect(bridgeDeal(7)).toEqual(bridgeDeal(7))
    expect(heartsDeal(9)).toEqual(heartsDeal(9))
  })

  it('the live path draws from crypto.getRandomValues, not Math.random', () => {
    const math = vi.spyOn(Math, 'random')
    const crypto = vi.spyOn(globalThis.crypto, 'getRandomValues')
    pokerDeck(secureInt)
    expect(crypto).toHaveBeenCalled()
    expect(math).not.toHaveBeenCalled()
  })

  it('a live hearts match keeps its picker for every hand', () => {
    const m = newMatch('standard', 1, secureInt)
    expect(m.pick).toBe(secureInt)
  })
})
