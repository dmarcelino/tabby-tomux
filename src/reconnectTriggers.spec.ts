// SPDX-License-Identifier: GPL-3.0-only
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ClickState, FocusState, PointerFocusFilter, RECONNECT_CLICK_SETTLE_MS, ReconnectClickGate, shouldReconnectOnClick, shouldReconnectOnFocus } from './reconnectTriggers'

describe('shouldReconnectOnClick (requirement "A click reconnects a disconnected tab")', () => {
    const offered: ClickState = { button: 0, selection: '', reconnectOffered: true, sessionOpen: false }

    it('reconnects on a primary-button click with nothing selected while a reconnect is offered', () => {
        expect(shouldReconnectOnClick(offered)).toBe(true)
    })

    it('ignores other mouse buttons', () => {
        expect(shouldReconnectOnClick({ ...offered, button: 1 })).toBe(false)
        expect(shouldReconnectOnClick({ ...offered, button: 2 })).toBe(false)
    })

    it('leaves a click that selected text alone', () => {
        expect(shouldReconnectOnClick({ ...offered, selection: 'Lost the connection' })).toBe(false)
    })

    it('does nothing without a reconnect offer', () => {
        expect(shouldReconnectOnClick({ ...offered, reconnectOffered: false })).toBe(false)
    })

    it('does nothing in a connected tab', () => {
        expect(shouldReconnectOnClick({ ...offered, sessionOpen: true })).toBe(false)
    })
})

describe('shouldReconnectOnFocus (requirement "Focusing a disconnected tab reconnects it")', () => {
    const offered: FocusState = {
        reconnectOffered: true,
        sessionOpen: false,
        disconnectedByHand: false,
        disposed: false,
        connecting: false,
        backoffAllows: true,
    }

    it('reconnects a tab that offers a reconnect', () => {
        expect(shouldReconnectOnFocus(offered)).toBe(true)
    })

    it('leaves a tab disconnected by hand alone', () => {
        expect(shouldReconnectOnFocus({ ...offered, disconnectedByHand: true })).toBe(false)
    })

    it('does nothing without a reconnect offer, as after an error a retry cannot fix', () => {
        expect(shouldReconnectOnFocus({ ...offered, reconnectOffered: false })).toBe(false)
    })

    it('does nothing in a connected tab', () => {
        expect(shouldReconnectOnFocus({ ...offered, sessionOpen: true })).toBe(false)
    })

    it('does nothing in a closed tab', () => {
        expect(shouldReconnectOnFocus({ ...offered, disposed: true })).toBe(false)
    })

    it('does nothing while a connect is running', () => {
        expect(shouldReconnectOnFocus({ ...offered, connecting: true })).toBe(false)
    })

    it('waits while the backoff says so (requirement "Focus reconnects back off while connects fail")', () => {
        expect(shouldReconnectOnFocus({ ...offered, backoffAllows: false })).toBe(false)
    })
})

describe('ReconnectClickGate (requirement "A click reconnects a disconnected tab", double and triple clicks)', () => {
    let state: Omit<ClickState, 'button'>
    let reconnects: number
    let gate: ReconnectClickGate

    beforeEach(() => {
        vi.useFakeTimers()
        state = { selection: '', reconnectOffered: true, sessionOpen: false }
        reconnects = 0
        gate = new ReconnectClickGate(() => state, () => { reconnects++ })
    })

    afterEach(() => {
        vi.useRealTimers()
    })

    it('reconnects once the settle time after a single click has passed', () => {
        gate.click({ button: 0, detail: 1 })
        vi.advanceTimersByTime(RECONNECT_CLICK_SETTLE_MS - 1)
        expect(reconnects).toBe(0)
        vi.advanceTimersByTime(1)
        expect(reconnects).toBe(1)
    })

    it('waits about one double-click interval', () => {
        expect(RECONNECT_CLICK_SETTLE_MS).toBe(500)
    })

    it('does not reconnect on a double click that selects a word', () => {
        gate.click({ button: 0, detail: 1 })
        vi.advanceTimersByTime(200)
        state = { ...state, selection: 'word' }
        gate.click({ button: 0, detail: 2 })
        vi.advanceTimersByTime(2 * RECONNECT_CLICK_SETTLE_MS)
        expect(reconnects).toBe(0)
    })

    it('does not reconnect on a triple click that selects a line', () => {
        gate.click({ button: 0, detail: 1 })
        gate.click({ button: 0, detail: 2 })
        gate.click({ button: 0, detail: 3 })
        vi.advanceTimersByTime(2 * RECONNECT_CLICK_SETTLE_MS)
        expect(reconnects).toBe(0)
    })

    it('reads the selection when the wait ends, not at the click', () => {
        gate.click({ button: 0, detail: 1 })
        state = { ...state, selection: 'dragged' }
        vi.advanceTimersByTime(RECONNECT_CLICK_SETTLE_MS)
        expect(reconnects).toBe(0)
    })

    it('does not reconnect if the tab reconnected meanwhile', () => {
        gate.click({ button: 0, detail: 1 })
        state = { ...state, reconnectOffered: false, sessionOpen: true }
        vi.advanceTimersByTime(RECONNECT_CLICK_SETTLE_MS)
        expect(reconnects).toBe(0)
    })

    it('ignores other mouse buttons', () => {
        gate.click({ button: 2, detail: 1 })
        vi.advanceTimersByTime(RECONNECT_CLICK_SETTLE_MS)
        expect(reconnects).toBe(0)
    })

    it('keeps only the last of two separate clicks', () => {
        gate.click({ button: 0, detail: 1 })
        vi.advanceTimersByTime(300)
        gate.click({ button: 0, detail: 1 })
        vi.advanceTimersByTime(RECONNECT_CLICK_SETTLE_MS)
        expect(reconnects).toBe(1)
    })

    it('does nothing after cancel, as when the tab is closed', () => {
        gate.click({ button: 0, detail: 1 })
        gate.cancel()
        vi.advanceTimersByTime(2 * RECONNECT_CLICK_SETTLE_MS)
        expect(reconnects).toBe(0)
    })
})

describe('PointerFocusFilter (Tabby emits focus on every click and, with focus-follows-mouse, every mouse move in a pane)', () => {
    beforeEach(() => {
        vi.useFakeTimers()
    })

    afterEach(() => {
        vi.useRealTimers()
    })

    it('treats focus as real when no pointer event came first', () => {
        expect(new PointerFocusFilter().focusFromPointer).toBe(false)
    })

    it('attributes focus emitted while a pointer event is dispatched to that event', () => {
        const filter = new PointerFocusFilter()
        filter.pointer()
        expect(filter.focusFromPointer).toBe(true)
    })

    it('forgets the pointer event once its dispatch is over', () => {
        const filter = new PointerFocusFilter()
        filter.pointer()
        vi.advanceTimersByTime(0)
        expect(filter.focusFromPointer).toBe(false)
    })

    it('keeps the mark through several pointer events in one dispatch', () => {
        const filter = new PointerFocusFilter()
        filter.pointer()
        filter.pointer()
        vi.advanceTimersByTime(0)
        expect(filter.focusFromPointer).toBe(false)
        expect(vi.getTimerCount()).toBe(0)
    })
})
