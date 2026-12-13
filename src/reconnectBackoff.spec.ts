// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest'
import { backoffDelayMs, ReconnectBackoff } from './reconnectBackoff'

function setup (): { backoff: ReconnectBackoff, advance: (ms: number) => void } {
    let now = 1_000_000
    return {
        backoff: new ReconnectBackoff(() => now),
        advance: ms => { now += ms },
    }
}

/** One attempt that fails right away. */
function fail (backoff: ReconnectBackoff, key: string): void {
    backoff.failed(backoff.begin(key))
}

describe('ReconnectBackoff (requirement "Focus reconnects back off while connects fail")', () => {
    it('allows an attempt when nothing has failed', () => {
        const { backoff } = setup()
        expect(backoff.canTry('k')).toBe(true)
        expect(backoff.remainingMs('k')).toBe(0)
    })

    it('waits 2 s after one failure', () => {
        const { backoff, advance } = setup()
        fail(backoff, 'k')
        expect(backoff.canTry('k')).toBe(false)
        expect(backoff.remainingMs('k')).toBe(2_000)
        advance(1_999)
        expect(backoff.canTry('k')).toBe(false)
        advance(1)
        expect(backoff.canTry('k')).toBe(true)
    })

    it('doubles the wait with each failure, up to one minute', () => {
        const { backoff, advance } = setup()
        const waits: number[] = []
        for (let i = 0; i < 8; i++) {
            fail(backoff, 'k')
            waits.push(backoff.remainingMs('k'))
            advance(backoff.remainingMs('k'))
        }
        expect(waits).toEqual([2_000, 4_000, 8_000, 16_000, 32_000, 60_000, 60_000, 60_000])
    })

    it('counts tabs that fail in the same round once', () => {
        const { backoff, advance } = setup()
        const a = backoff.begin('k')
        const b = backoff.begin('k')
        advance(100)
        backoff.failed(a)
        advance(50)
        backoff.failed(b)
        expect(backoff.remainingMs('k')).toBe(2_000 - 50)
        advance(2_000)
        fail(backoff, 'k')
        expect(backoff.remainingMs('k')).toBe(4_000)
    })

    it('resets the wait after a success', () => {
        const { backoff } = setup()
        for (let i = 0; i < 4; i++) {
            fail(backoff, 'k')
        }
        backoff.succeeded('k')
        expect(backoff.canTry('k')).toBe(true)
        fail(backoff, 'k')
        expect(backoff.remainingMs('k')).toBe(2_000)
    })

    it('ignores the failure of an attempt begun before a success', () => {
        const { backoff } = setup()
        const stale = backoff.begin('k')
        backoff.succeeded('k')
        backoff.failed(stale)
        expect(backoff.canTry('k')).toBe(true)
    })

    it('keeps each host and session separate', () => {
        const { backoff } = setup()
        fail(backoff, 'a')
        expect(backoff.canTry('a')).toBe(false)
        expect(backoff.canTry('b')).toBe(true)
    })
})

describe('backoffDelayMs', () => {
    it('is 2 s doubling, capped at 60 s, and 0 without failures', () => {
        expect([0, 1, 2, 3, 4, 5, 6, 30].map(backoffDelayMs)).toEqual([0, 2_000, 4_000, 8_000, 16_000, 32_000, 60_000, 60_000])
    })
})
