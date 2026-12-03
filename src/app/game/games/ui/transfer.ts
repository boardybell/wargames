// End-of-game handoff: every LIST GAMES result counts down and then transfers
// the player to Bond Bell & Co. (Design pick 2026-12-02: countdown redirect.)
//
// The countdown is off under automation (navigator.webdriver) and in unit
// tests so suites that dwell on a result screen never navigate away. A URL
// query flag overrides both: ?transfer=on forces it, ?transfer=off disables it.
import { urlFor } from '../../../urlFor'

export const TRANSFER_URL = 'https://bondbellandco.com/'
export const TRANSFER_NAME = 'BOND BELL & CO.'
export const TRANSFER_SECONDS = 10

export function transferEnabled(): boolean {
  if (typeof window === 'undefined') return false
  const flag = new URLSearchParams(window.location.search).get('transfer')
  if (flag === 'on') return true
  if (flag === 'off') return false
  if (typeof navigator !== 'undefined' && navigator.webdriver) return false
  return import.meta.env.MODE !== 'test'
}

/** Indirection so tests can observe the transfer without navigating. */
export const transferNav = {
  go(url: string): void {
    window.location.assign(url)
  },
}

/** Games with end-screen line art (public/art/games/<slug>.avif + .jpg). */
const ART = new Set([
  'falkens-maze',
  'blackjack',
  'gin-rummy',
  'hearts',
  'bridge',
  'checkers',
  'chess',
  'poker',
  'fighter-combat',
  'guerrilla-engagement',
  'desert-warfare',
  'air-to-ground',
  'theaterwide-tactical',
  'theaterwide-biochem',
])

export function gameArt(slug: string | undefined): { avif: string; jpg: string } | null {
  if (!slug || !ART.has(slug)) return null
  return { avif: urlFor(`art/games/${slug}.avif`), jpg: urlFor(`art/games/${slug}.jpg`) }
}
