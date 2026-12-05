// SPDX-License-Identifier: GPL-3.0-only
/**
 * When a click or focus reconnects a disconnected tomux tab (change
 * reconnect-on-click-and-focus, design D1, D2, D4). Pure, so the spec's
 * "reconnects / does not" scenarios are unit tested; the tab only wires them up.
 */

export interface ClickState {
    /** `MouseEvent.button`: 0 is the primary button. */
    button: number
    /** The text selected in the terminal after the click. */
    selection: string
    /** Tabby's "Press any key to reconnect" is showing. */
    reconnectOffered: boolean
    sessionOpen: boolean
}

/** A click reconnects as a key press does, unless it selected text. */
export function shouldReconnectOnClick (state: ClickState): boolean {
    return state.button === 0
        && state.selection === ''
        && state.reconnectOffered
        && !state.sessionOpen
}

export interface FocusState {
    /** Tabby's "Press any key to reconnect" is showing. */
    reconnectOffered: boolean
    sessionOpen: boolean
    /** The user disconnected the tab with Tabby's disconnect hotkey. */
    disconnectedByHand: boolean
    disposed: boolean
    /** A connect of this tab is running. */
    connecting: boolean
    /** The backoff for the tab's host and session allows an attempt now. */
    backoffAllows: boolean
}

/** Focus reconnects a tab that offers a reconnect, unless the user disconnected it or the backoff waits. */
export function shouldReconnectOnFocus (state: FocusState): boolean {
    return state.reconnectOffered
        && !state.sessionOpen
        && !state.disconnectedByHand
        && !state.disposed
        && !state.connecting
        && state.backoffAllows
}

/** About one double-click interval: how long a click waits before it may reconnect. */
export const RECONNECT_CLICK_SETTLE_MS = 500

/**
 * Turns clicks into at most one reconnect (design D1). A single click waits
 * RECONNECT_CLICK_SETTLE_MS, then decides with `shouldReconnectOnClick` on
 * the state read at that moment. A further click of a double or triple click
 * (`detail` > 1) cancels it: on the first click xterm has not selected the
 * word or line yet, so the selection alone cannot tell.
 */
export class ReconnectClickGate {
    private timer: ReturnType<typeof setTimeout> | null = null

    constructor (
        /** The tab's state when the wait ends (selection, offer, session). */
        private readState: () => Omit<ClickState, 'button'>,
        private reconnect: () => void,
    ) { }

    click (event: { button: number, detail: number }): void {
        this.cancel()
        if (event.detail > 1) {
            return // part of a double or triple click: it selects text
        }
        const button = event.button
        this.timer = setTimeout(() => {
            this.timer = null
            if (shouldReconnectOnClick({ button, ...this.readState() })) {
                this.reconnect()
            }
        }, RECONNECT_CLICK_SETTLE_MS)
    }

    /** Drops a waiting click, for example when the tab is closed. */
    cancel (): void {
        if (this.timer) {
            clearTimeout(this.timer)
            this.timer = null
        }
    }
}

/**
 * Tells focus the user gave a tab (selecting it, focusing a split pane from
 * the keyboard, bringing Tabby to the front) from focus Tabby emits for a
 * pointer event inside it. Tabby's split container calls `focus(tab)` on
 * every click in a pane, and on every mouse move with "focus follows mouse",
 * so a drag-select or a double click would otherwise reconnect through focus,
 * past the click rule's selection check (design D2).
 *
 * The tab calls `pointer()` from a capture-phase listener on its host element,
 * which runs before the split container's own listener on that element; the
 * mark lasts until the event's dispatch is over.
 */
export class PointerFocusFilter {
    private marked = false

    pointer (): void {
        if (this.marked) {
            return
        }
        this.marked = true
        setTimeout(() => { this.marked = false })
    }

    /** True while a pointer event inside the tab is being dispatched. */
    get focusFromPointer (): boolean {
        return this.marked
    }
}
