# Design

## Context

Output of a Tabby session takes this path (tabby-terminal 1.0.231, `session.ts` and `api/middleware.ts`):

`emitOutput(data)` → `middleware.feedFromSession` → each middleware in the chain → `middleware.outputToTerminal$` → `BaseSession` (holds it in `initialDataBuffer` until `releaseInitialDataBuffer()`, then calls `output.next(data.toString())` and `binaryOutput.next(data)`) → the tab's subscription to `session.output$` → `tab.write()` → xterm.js.

Two kinds of consumers hook into this path:

- **Filters** sit in the middleware chain and can change, hide or answer output. Tabby's `OSCProcessor` (OSC 1337 directory reports) is always there. Decorators add more: Tabby's ZMODEM detection, and tabby-trzsz 1.0.9, whose `TrzszDecorator` calls `terminal.session.middleware.unshift(new TrzszSessionMiddleware(...))` (read from the published package's source map).
- **Listeners** subscribe to `session.output$` or `binaryOutput$`: the tab itself, Tabby's debug "save output" decorator, the tab's activity indicator (through the tab's own `binaryOutput$`), and any plugin that records output.

In `TomuxPaneSession`, the output gate hands `emitEntry` four kinds of entries. `redraw` entries carry what tomux draws from a capture: `CLEAR_SCREEN`, the pane switch marker and `renderCapture`'s text, plus the pane rows keeper's region for the capture's height. `text` entries carry live `%output`. `layout` and `reapply` entries carry the keeper's scroll region sequences. Today all of them go through `emitText` → `splitOutput` → `emitOutput`.

The tab creates the session, calls `setSession`, awaits `session.start(...)` (which emits the adoption redraw) and then calls `session.releaseInitialDataBuffer()` (`src/components/tomuxTab.component.ts`, `initializeSession` path).

## Goals / Non-Goals

**Goals:**
- No filter in the middleware chain ever acts on a redraw, whichever plugin installed it.
- Listeners and the screen get redraws as they do now.
- Live output is unchanged.
- Redraw and live output keep their order, during start-up too.
- No trzsz-specific code in tomux.

**Non-Goals:**
- Hiding the raw text earlier transfers left in tmux's history.
- Choosing per plugin which filters see redraws.
- Changing which output tomux counts as a redraw.

## Decisions

### 1. Only `redraw` entries skip the middleware chain

The gate already marks what comes from a capture. `redraw` entries go to the session's output streams directly. `text` entries go through `emitOutput` as before. `layout` and `reapply` entries stay on the normal path too: they are tomux's own scroll region sequences, no filter reacts to them, and moving them would widen the change for nothing.

### 2. The direct path uses `BaseSession`'s protected `output` and `binaryOutput` subjects

For each piece of a redraw, the session calls `this.output.next(piece.toString('utf-8'))` and `this.binaryOutput.next(piece)`, which is what `BaseSession` itself does with the middleware chain's output.

Alternatives rejected:
- **The tab's public `write()`** (tomux already uses it for its notices). It reaches the screen but skips every listener of `session.output$` and the tab's activity indicator, and the session would need a callback into the tab.
- **Taking filters out of the chain during a redraw.** The chain's list of middlewares is private, middlewares carry no names, and output arriving meanwhile would race.
- **Feeding the redraw into the last middleware.** Needs the private list too.
- **Keeping the NUL break** (change redraw-without-transfer-starts). It covers trzsz only, and every new plugin would need its own patch.

`output` and `binaryOutput` are `protected` members in tabby-terminal's public typings of `BaseSession`, the class tomux is required to extend. That makes them API for subclasses, not hidden internals or deep imports, so this stays in `src/paneSession.ts` rather than `src/tabbyAdapter.ts`. The code gets a comment saying it mirrors `BaseSession`'s handling of `outputToTerminal$`.

### 3. The pane session queues its output until `releaseInitialDataBuffer()`

`BaseSession` holds middleware output in its private `initialDataBuffer` until `releaseInitialDataBuffer()` is called. The direct path would skip that buffer, so output could reach listeners before Tabby asked for it, or in the wrong order relative to output held there.

Until release, `TomuxPaneSession` queues every piece it produces, both kinds, in order. It overrides `releaseInitialDataBuffer()`: it calls `super.releaseInitialDataBuffer()` first, which passes on anything a middleware emitted by itself, and then replays its queue in order, `text` pieces through `emitOutput` and redraw pieces through the direct path. After release, pieces go out at once.

Alternative rejected: have the tab call `releaseInitialDataBuffer()` before `start()`. That changes the tab's start-up order to suit the session, and the session would still depend on its caller to stay correct.

### 4. The NUL break is removed; the 16 KiB pieces stay

`renderCapture` draws captured text unchanged again: `TRZSZ_START`, `TRZSZ_START_BROKEN` and `capturedText`'s replacement go, along with their tests. The redraw's pieces no longer reach ZMODEM detection, so the stack overflow that motivated 16 KiB pieces can't come from a redraw any more. The split stays for all output: tomux doesn't bound the size of one live `%output` notification, the split costs nothing for output under 16 KiB, and one code path for both kinds is simpler. The requirement "Output reaches Tabby in pieces of bounded size" stays as it is.

## Risks / Trade-offs

- [A filter that rewrites output (for example, colours keywords) changes live output but not redraws] → Accepted: a redraw rebuilds the screen and isn't new output. Documented in the Limitations.
- [A filter holding bytes back (part of a marker, an active transfer) can be overtaken by a redraw] → Accepted. A redraw during a live trzsz or ZMODEM transfer is now drawn on the screen beside the transfer's progress instead of going into the transfer, which could break it.
- [Tabby changes what `BaseSession` does with middleware output] → tomux would no longer mirror it. Removal of the subjects fails the typecheck. Other changes need the Tabby check in `doc/TESTING.md` when moving to a new Tabby release.
- [Order depends on filters passing output on synchronously] → Tabby's `OSCProcessor` and ZMODEM detection pass idle output on synchronously, and so does trzsz's filter outside a transfer as far as its source shows. The ordering scenario is checked in a running Tabby with tabby-trzsz installed.
- [OSC 1337 directory reports in captured text no longer reach `OSCProcessor`] → No loss: such reports in history are stale, and tomux reads the pane's directory from tmux.

## Migration Plan

No migration. The change ships with the next release. Rolling back is reverting the change, which brings back the NUL break.
