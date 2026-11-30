// SPDX-License-Identifier: GPL-3.0-only
/**
 * What a tomux tab shows after a failed connect, and whether it offers Tabby's
 * "Press any key to reconnect" (change recover-failed-connect, design D1).
 * Only a configuration error is left without the offer: a retry cannot fix it.
 */
import { TmuxVersionError } from './tmux/connection'

export type ConnectFailure =
    /** An invalid session name or a tomux profile error, already worded. */
    | { stage: 'config', message: string }
    /** `ssh`: SSH setup failed; `tmux`: the tmux connection did not open; `attach`: no window was bound. */
    | { stage: 'ssh' | 'tmux' | 'attach', error: unknown }

export interface ConnectFailureDecision {
    message: string
    offerReconnect: boolean
}

export function decideConnectFailure (failure: ConnectFailure): ConnectFailureDecision {
    switch (failure.stage) {
        case 'config':
            return { message: failure.message, offerReconnect: false }
        case 'ssh':
            return { message: `Could not connect: ${failure.error}`, offerReconnect: true }
        case 'tmux':
            return {
                message: failure.error instanceof TmuxVersionError ? failure.error.message : `Could not start tmux: ${failure.error}`,
                offerReconnect: true,
            }
        case 'attach':
            return { message: `Could not attach to a tmux window: ${failure.error}`, offerReconnect: true }
    }
}

/** What `reportConnectFailure` needs from the tab (TomuxTabComponent). */
export interface ConnectFailureTab {
    /** True once the tab was closed; a closed tab shows nothing. */
    readonly disposed: boolean
    writeError (message: string): void
    /** Tabby's "Press any key to reconnect" (ConnectableTerminalTabComponent, design D2). */
    offerReconnection (): void
}

/** Show why the connect failed and, unless a retry cannot help, offer a reconnect. */
export function reportConnectFailure (tab: ConnectFailureTab, failure: ConnectFailure): void {
    if (tab.disposed) {
        return
    }
    const { message, offerReconnect } = decideConnectFailure(failure)
    tab.writeError(message)
    if (offerReconnect) {
        tab.offerReconnection()
    }
}
