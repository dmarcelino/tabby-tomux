// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from 'vitest'
import { ConnectFailure, decideConnectFailure, reportConnectFailure } from './connectFailure'
import { TmuxVersionError } from './tmux/connection'

describe('decideConnectFailure (requirement "A failed connect offers a reconnect")', () => {
    it('offers a reconnect after the SSH connection could not be set up', () => {
        expect(decideConnectFailure({ stage: 'ssh', error: new Error('Authentication failed') }))
            .toEqual({ message: 'Could not connect: Error: Authentication failed', offerReconnect: true })
    })

    it('offers a reconnect after the tmux connection could not be opened, showing a version error as is', () => {
        expect(decideConnectFailure({ stage: 'tmux', error: new Error('tmux control mode did not start (lost); the host printed nothing') }))
            .toEqual({ message: 'Could not start tmux: Error: tmux control mode did not start (lost); the host printed nothing', offerReconnect: true })
        expect(decideConnectFailure({ stage: 'tmux', error: new TmuxVersionError('tmux 1.8', '2.1') }))
            .toEqual({ message: 'tomux needs tmux 2.1 or newer, but the host has tmux 1.8', offerReconnect: true })
    })

    it('offers a reconnect after no tmux window could be attached', () => {
        expect(decideConnectFailure({ stage: 'attach', error: new Error('no such window: @7') }))
            .toEqual({ message: 'Could not attach to a tmux window: Error: no such window: @7', offerReconnect: true })
    })

    it('shows a configuration error without offering a reconnect', () => {
        expect(decideConnectFailure({ stage: 'config', message: 'Invalid tmux session name "a:b"' }))
            .toEqual({ message: 'Invalid tmux session name "a:b"', offerReconnect: false })
    })
})

describe('reportConnectFailure (requirement "A failed connect offers a reconnect", tab side)', () => {
    function tab (disposed = false): { calls: string[], disposed: boolean, writeError: (message: string) => void, offerReconnection: () => void } {
        const calls: string[] = []
        return {
            calls,
            disposed,
            writeError: message => calls.push(`error: ${message}`),
            offerReconnection: () => calls.push('offer reconnect'),
        }
    }

    it('reconnect fails: the tab shows the error, then offers a reconnect', () => {
        const t = tab()
        reportConnectFailure(t, { stage: 'tmux', error: new Error('tmux control mode did not start (lost); the host printed nothing') })
        expect(t.calls).toEqual([
            'error: Could not start tmux: Error: tmux control mode did not start (lost); the host printed nothing',
            'offer reconnect',
        ])
    })

    it('SSH login fails: the tab shows the error, then offers a reconnect', () => {
        const t = tab()
        reportConnectFailure(t, { stage: 'ssh', error: new Error('Authentication rejected') })
        expect(t.calls).toEqual(['error: Could not connect: Error: Authentication rejected', 'offer reconnect'])
    })

    it('invalid session name: the tab shows the error without a reconnect offer', () => {
        const t = tab()
        reportConnectFailure(t, { stage: 'config', message: 'Invalid tmux session name "a:b"' })
        expect(t.calls).toEqual(['error: Invalid tmux session name "a:b"'])
    })

    it('a tab closed while connecting shows nothing', () => {
        const failures: ConnectFailure[] = [
            { stage: 'ssh', error: new Error('x') },
            { stage: 'tmux', error: new Error('x') },
            { stage: 'attach', error: new Error('x') },
            { stage: 'config', message: 'x' },
        ]
        const t = tab(true)
        for (const failure of failures) {
            reportConnectFailure(t, failure)
        }
        expect(t.calls).toEqual([])
    })
})
