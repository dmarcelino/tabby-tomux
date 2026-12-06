# Design

## Decisions

### 1. Break the trzsz marker with a NUL character

tabby-trzsz (trzsz-js) finds the marker by comparing the raw output bytes against `::TRZSZ:TRANSFER`. Any byte inside the marker stops the match. The byte must not change what the tab shows:

- `ESC[m` (style reset) was rejected: a styled marker would lose its style. A headless xterm.js check showed different cells.
- Save/restore cursor (`ESC 7` / `ESC 8`) was rejected: it overwrites the cursor a program saved, which the alternate-screen redraw relies on.
- NUL (0x00) is ignored by VT100-style terminals. In headless xterm.js, the marker with a NUL renders the same cells, styles and cursor as without it, including when `::TRZSZ` ends at the right margin.

Only the captured text (history, screen, and the program's alternate screen) is changed. A redraw shows output that was already handled when it was first printed. Live `%output` is passed on unchanged.

### 2. Pieces of at most 16 KiB, split at line ends

Tabby's ZMODEM detection calls `cache.push.apply(cache, bytes)` on each piece of output. V8 limits the number of arguments a call can take, depending on stack size; the failures came from redraws of hundreds of kilobytes. 16 KiB is well below any such limit and still only about 20 pieces for a 2,000-line pane.

Splitting at line ends keeps every piece valid UTF-8 and never splits an escape sequence from `capture-pane -e`, which ends its sequences within a line. A single line longer than 16 KiB (the capture joins wrapped lines, so a minified file printed with `cat` is one line) is cut within the line, at a UTF-8 character boundary. That can split an escape sequence, which is safe: tmux itself already splits live `%output` at arbitrary points, so Tabby's middlewares and xterm.js accept split output.

The output is encoded once and cut into views of that buffer, so output under 16 KiB, which is nearly all live output, is passed on as one buffer with no extra work.

### 3. A transfer still waiting at reconnect is not answered

A capture can't tell a marker whose transfer finished from one whose `tsz` is still waiting because the connection dropped before its output reached the tab. Every captured marker is broken up. Leaving one whole when it looks recent (for example, the last line on screen) was rejected: it guesses, and a wrong guess freezes the tab again. A `tsz` left waiting is ended with Ctrl+C in the pane.
