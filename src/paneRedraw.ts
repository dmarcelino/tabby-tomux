// SPDX-License-Identifier: GPL-3.0-only
/**
 * The terminal output that draws a pane again from a tmux capture: its
 * screens, cursor, cursor visibility and mouse mode (change
 * restore-alternate-screen).
 */
import type { TmuxPaneCapture, TmuxPaneModes } from './tmux/controlClient'

/** SGR 0: default text style (no underline, bold, colours, ...). */
export const RESET_STYLE = '\x1b[0m'
const ENTER_ALTERNATE_SCREEN = '\x1b[?1049h'
const LEAVE_ALTERNATE_SCREEN = '\x1b[?1049l'
const CURSOR_HOME = '\x1b[H'
/** Every mouse tracking mode and encoding off. */
const MOUSE_OFF = '\x1b[?1000l\x1b[?1002l\x1b[?1003l\x1b[?1005l\x1b[?1006l'
/** What trzsz's `tsz` and `trz` print to start a transfer; the tabby-trzsz plugin watches output for it. */
const TRZSZ_START = /::TRZSZ:TRANSFER:/g
/**
 * The start marker with a NUL inside: terminals ignore NUL, so it looks the
 * same, but tabby-trzsz no longer finds it (change redraw-without-transfer-starts).
 */
const TRZSZ_START_BROKEN = '::TRZSZ\0:TRANSFER:'
/** A terminal's modes before any program changed them: cursor shown, mouse off. */
export const DEFAULT_MODES: TmuxPaneModes = { cursorVisible: true, mouseMode: null, mouseEncoding: null }

/**
 * Clear screen and scrollback, cursor home, default modes: the pane is drawn
 * again from scratch. The tab first goes back to its normal screen,
 * whichever screen it was on, so the redraw clears the normal screen and its
 * scrollback. The style is reset after that, because leaving the alternate
 * screen restores the style saved with the cursor, and ESC[2J paints with
 * the current background. The modes are reset so that, when no capture
 * follows (it failed), the previous program's hidden cursor and mouse
 * tracking don't stay on; a capture sets the pane's own modes.
 */
export const CLEAR_SCREEN = LEAVE_ALTERNATE_SCREEN + RESET_STYLE + '\x1b[2J\x1b[3J\x1b[H' + renderModes(DEFAULT_MODES)

/**
 * The redraw of a capture. A normal pane is its history and screen, then its
 * cursor. A pane in the alternate screen is the shell's history and screen,
 * the cursor the program's exit restores, the switch to the alternate screen,
 * then the program's screen and cursor. Both end with the pane's modes.
 *
 * The tab shows the pane from its top row: the pane's output places the
 * cursor counting from there. A pane can be shorter than the tab (the window
 * has other panes), so each screen gets a scroll region of the pane's height
 * and keeps it after the redraw. The history scrolls out of it into the
 * scrollback and the screen ends on the pane's rows, whatever the tab's
 * height; the tab's rows below the pane stay empty. The pane's output then
 * scrolls those rows as tmux scrolls the pane (`PaneRowsKeeper` keeps the
 * region in place).
 *
 * The text style is reset on both sides of each captured text. capture-pane
 * -e assumes it starts from the default style, so a style left on by earlier
 * output would colour its plain cells. It also never ends with a reset, so a
 * capture whose last cell is styled would leave that style on for the
 * program's next redraw. tmux can't report the program's current style;
 * between screen updates it is the default. The reset before ESC[?1049h also
 * makes the default style the one the program's exit restores.
 *
 * A captured trzsz start marker is output a transfer already handled when it
 * was printed: it is broken up so the redraw doesn't start another one.
 */
export function renderCapture (capture: TmuxPaneCapture): string {
    let out = paneRows(capture.paneHeight) + RESET_STYLE + capturedText(capture.text) + RESET_STYLE
    const alternate = capture.alternate
    if (alternate) {
        if (alternate.savedCursor) {
            out += moveCursor(alternate.savedCursor.x, alternate.savedCursor.y)
        }
        // ESC[?1049h clears the alternate screen but leaves the cursor where
        // it was, and gives it the whole screen as its region: draw the
        // program's screen from the top, in the pane's rows.
        out += ENTER_ALTERNATE_SCREEN + (paneRows(capture.paneHeight) || CURSOR_HOME) +
            RESET_STYLE + capturedText(alternate.text) + RESET_STYLE
    }
    return out + moveCursor(capture.cursorX, capture.cursorY) + renderModes(capture.modes)
}

/** Cursor visibility, then every mouse mode off and the pane's mode and encoding on. */
export function renderModes (modes: TmuxPaneModes): string {
    let out = (modes.cursorVisible ? '\x1b[?25h' : '\x1b[?25l') + MOUSE_OFF
    if (modes.mouseMode) {
        out += `\x1b[?${modes.mouseMode}h`
    }
    if (modes.mouseEncoding) {
        out += `\x1b[?${modes.mouseEncoding}h`
    }
    return out
}

/**
 * A scroll region of the pane's `height` rows from the top row; DECSTBM also
 * homes the cursor. Lines that scroll off a region starting at the top row go
 * to the scrollback. Nothing for a height of 0 (unknown).
 */
function paneRows (height: number): string {
    return height > 0 ? `\x1b[1;${height}r` : ''
}

function capturedText (text: string): string {
    return toCrlf(text).replace(TRZSZ_START, TRZSZ_START_BROKEN)
}

function toCrlf (text: string): string {
    return text.replace(/\n/g, '\r\n')
}

function moveCursor (x: number, y: number): string {
    return `\x1b[${y + 1};${x + 1}H`
}
