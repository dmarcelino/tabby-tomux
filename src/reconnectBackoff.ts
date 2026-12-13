// SPDX-License-Identifier: GPL-3.0-only
/**
 * How long focus waits before it reconnects a tab again, per connection key
 * (SSH host + tmux session), while connects keep failing (change
 * reconnect-on-click-and-focus, design D3). Every connect records its outcome,
 * but only focus asks `canTry`: a click, a key press or Reconnect always tries.
 *
 * Tabs that fail in the same round count once: a failure counts only if no
 * failure or success was recorded for the key since the attempt began.
 */

const FIRST_DELAY_MS = 2_000
const MAX_DELAY_MS = 60_000

/** The wait after `failures` consecutive failures: 0, then 2 s doubling, at most 60 s. */
export function backoffDelayMs (failures: number): number {
    if (failures <= 0) {
        return 0
    }
    return Math.min(FIRST_DELAY_MS * 2 ** Math.min(failures - 1, 30), MAX_DELAY_MS)
}

/** One connect, from `begin` to `failed` (or `succeeded`). */
export interface BackoffAttempt {
    readonly key: string
    /** The key's epoch when the attempt began. */
    readonly epoch: number
}

interface Entry {
    failures: number
    lastFailureAt: number
    /** Bumped on every recorded failure and success. */
    epoch: number
}

export class ReconnectBackoff {
    private entries = new Map<string, Entry>()

    constructor (private now: () => number = Date.now) { }

    /** True when focus may start a connect for `key` now. */
    canTry (key: string): boolean {
        return this.remainingMs(key) === 0
    }

    /** How long focus still has to wait for `key`, in milliseconds. */
    remainingMs (key: string): number {
        const entry = this.entries.get(key)
        if (!entry || entry.failures === 0) {
            return 0
        }
        return Math.max(0, entry.lastFailureAt + backoffDelayMs(entry.failures) - this.now())
    }

    begin (key: string): BackoffAttempt {
        return { key, epoch: this.entry(key).epoch }
    }

    failed (attempt: BackoffAttempt): void {
        const entry = this.entry(attempt.key)
        if (entry.epoch !== attempt.epoch) {
            return // another tab already recorded this round
        }
        entry.failures++
        entry.lastFailureAt = this.now()
        entry.epoch++
    }

    succeeded (key: string): void {
        const entry = this.entry(key)
        entry.failures = 0
        entry.epoch++
    }

    private entry (key: string): Entry {
        let entry = this.entries.get(key)
        if (!entry) {
            entry = { failures: 0, lastFailureAt: 0, epoch: 0 }
            this.entries.set(key, entry)
        }
        return entry
    }
}
