import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { GameResult, GameShell, TransferCountdown } from '@app/game/games/ui/GameShell'
import { TRANSFER_URL, transferEnabled, transferNav } from '@app/game/games/ui/transfer'

describe('end-of-game transfer to Bond Bell & Co.', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('is off in unit tests unless forced', () => {
    expect(transferEnabled()).toBe(false)
  })

  it('counts down from 10 and transfers at zero', () => {
    const go = vi.spyOn(transferNav, 'go').mockImplementation(() => {})
    render(<TransferCountdown enabled />)
    expect(screen.getByTestId('transfer')).toHaveAttribute('data-left', '10')
    act(() => vi.advanceTimersByTime(9000))
    expect(screen.getByTestId('transfer')).toHaveAttribute('data-left', '1')
    expect(go).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(1000))
    expect(go).toHaveBeenCalledWith(TRANSFER_URL)
    expect(go).toHaveBeenCalledTimes(1)
  })

  it('CANCEL stops the transfer and leaves a plain link', () => {
    const go = vi.spyOn(transferNav, 'go').mockImplementation(() => {})
    render(<TransferCountdown enabled />)
    act(() => vi.advanceTimersByTime(3000))
    fireEvent.click(screen.getByTestId('transfer-cancel'))
    act(() => vi.advanceTimersByTime(20000))
    expect(go).not.toHaveBeenCalled()
    expect(screen.getByTestId('transfer-link')).toHaveAttribute('href', TRANSFER_URL)
  })

  it('Escape cancels too', () => {
    const go = vi.spyOn(transferNav, 'go').mockImplementation(() => {})
    render(<TransferCountdown enabled />)
    fireEvent.keyDown(window, { key: 'Escape' })
    act(() => vi.advanceTimersByTime(20000))
    expect(go).not.toHaveBeenCalled()
  })

  it('GO NOW links straight to the site', () => {
    render(<TransferCountdown enabled />)
    expect(screen.getByTestId('transfer-go')).toHaveAttribute('href', TRANSFER_URL)
  })

  it('every game result shows its art and the transfer', () => {
    const { container } = render(
      <GameShell slug="chess" title="CHESS" onExit={() => {}} side={<GameResult outcome="win" headline="YOU WIN" reason="MATE." />}>
        <div />
      </GameShell>,
    )
    expect(container.querySelector('.gs-result-art img')?.getAttribute('src')).toMatch(/art\/games\/chess\.jpg$/)
    expect(screen.getByTestId('transfer-link')).toBeInTheDocument()
  })
})
