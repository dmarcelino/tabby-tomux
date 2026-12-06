# Proposal

## Why

A tomux tab froze after it reconnected: typing did nothing until the user pressed Ctrl+C. The pane's history held the start marker of an earlier trzsz download (`::TRZSZ:TRANSFER:S:1.1.7:<id>`, printed by `tsz`). When tomux redrew the tab from that history, the tabby-trzsz plugin read the marker as a new download. It typed its handshake reply (`#ACT:...`) into the pane's shell and waited for a `tsz` that wasn't running. While it waits, it drops every key except Ctrl+C and hides the pane's output. tabby-trzsz skips only markers it has already seen in the same tab, and a redrawn tab starts with none seen. The user confirmed the cause: Ctrl+C cancelled the transfer (`#fail:` "Stopped") and the tab worked again.

The same log shows Tabby's built-in ZMODEM detection failing with `Maximum call stack size exceeded` on 17 redraws of panes with 1,000 to 2,000 lines of history. tomux passes a redraw to Tabby as one piece of output. ZMODEM detection copies each piece with `Array.prototype.push.apply`, which overflows the stack for a piece that large. Tabby catches the error and shows the output anyway, so the tab works, but every large redraw logs an error and skips ZMODEM detection.

## What Changes

- When tomux draws a pane from a tmux capture, it inserts a NUL character inside each trzsz start marker in the captured text (`::TRZSZ\0:TRANSFER:`). Terminals ignore NUL, so the tab looks the same, but no transfer starts from a redraw. Output the pane prints after the capture is passed on unchanged, so `tsz` and `trz` run in the tab keep working.
- tomux passes output to Tabby in pieces of at most 16 KiB, split at line ends. A single line longer than that is split within the line, at a character boundary.

Trade-off: a `tsz` whose start marker reached tmux while the tab was disconnected, and that is still waiting when the tab reconnects, gets no reply from the redraw. The user presses Ctrl+C in the pane, as for any transfer the client never answered. Before this change the redraw might have started it, by the same accident that froze tabs.

Out of scope:
- ZMODEM start markers in captures. They start with the control character ZDLE (0x18), which tmux doesn't keep in the pane's history, so a capture can't contain one.
- tabby-trzsz's own handling of repeated markers.

## Capabilities

### New Capabilities
<!-- None. -->

### Modified Capabilities
- `tmux-window-tabs`: new requirements: a redrawn tab doesn't start file transfers from the pane's history, and output reaches Tabby in pieces of bounded size.

## Impact

- **Code**: `src/paneRedraw.ts` (`renderCapture` breaks up trzsz start markers in the captured text), `src/paneSession.ts` (`emitText` splits large output), and their unit tests.
- **Tabby APIs**: none new. Nothing goes into `src/tabbyAdapter.ts`.
- **Docs**: `doc/TESTING.md` (the Tabby check). No README or site change: this fixes a fault and adds no limit.
