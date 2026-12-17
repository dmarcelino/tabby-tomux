# Proposal

## Why

When tomux draws a tab again from a tmux capture (adopting a window after Tabby restarts, reconnecting, following a new active pane), it passes the redraw to Tabby as ordinary session output. Every Tabby plugin that filters output therefore treats replayed history as if a program had just printed it. tabby-trzsz is one such plugin. It saw an old `tsz` start marker in a redraw, started a transfer nobody answered and froze the tab. Change redraw-without-transfer-starts fixed that one case by inserting a NUL inside each captured trzsz marker. That fix is trzsz code in tomux, and it protects against nothing else: any other plugin that watches output for its own marker can freeze a redrawn tab the same way.

A redraw is not new output from the program. It rebuilds the screen. tomux should show it without handing it to the plugins that act on output.

## What Changes

- A redraw from a tmux capture skips Tabby's session middleware chain, where output filters such as tabby-trzsz and Tabby's ZMODEM detection run. The pane session passes the redraw straight to its output streams (`output$`, `binaryOutput$`). Output listeners, the tab and the screen still receive it, as before.
- Output the pane prints after the capture still goes through the middleware chain unchanged, so `tsz`, `trz` and ZMODEM transfers started in the tab keep working.
- Redraw output and live output reach the tab in the order the pane session produced them, including while the session holds its first output during start-up.
- The trzsz-specific NUL break in `renderCapture` is removed. A captured trzsz marker is drawn as it was printed.
- The 16 KiB limit on output pieces stays for all output.
- README and website Limitations: a redrawn tab shows the pane's history as tmux keeps it, including the raw text of earlier trzsz transfers, and plugins that change or hide output don't act on a redraw.

Trade-offs, accepted:
- A plugin that rewrites output (for example, colouring keywords) changes live output but not a redraw, so the same lines can look different after a redraw.
- A redraw that happens during a live transfer is drawn on the screen next to the transfer's progress, instead of going into the transfer.

Out of scope:
- Hiding the raw text an earlier transfer left in tmux's history. Only protocol-specific code could tell it apart from other output.
- A setting that picks which plugins see redraws. Tabby offers no way to list or address the middlewares in a session.

## Capabilities

### New Capabilities
<!-- None. -->

### Modified Capabilities
- `tmux-window-tabs`: "Redrawn history does not start file transfers" becomes generic. A redraw skips the output filters for every plugin, listeners still receive it, and the order of redraw and live output is kept.

## Impact

- **Code**: `src/paneSession.ts` (redraw entries go to the session's output streams, with ordering during start-up), `src/paneRedraw.ts` (NUL break removed), and their unit tests (`src/paneSession.spec.ts`, `src/paneRedraw.spec.ts`).
- **Tabby APIs**: `BaseSession`'s protected `output` and `binaryOutput` subjects and its public `releaseInitialDataBuffer()`, from tabby-terminal's public typings. Nothing goes into `src/tabbyAdapter.ts` (see design).
- **Docs**: `README.md` and `site/content/index.html` (Limitations), `doc/TESTING.md` (the Tabby check).
