## Context

`TomuxTabComponent.connect()` (`src/components/tomuxTab.component.ts`) runs on the first show of a tab and on every reconnect. It returns early on every failure, after `writeError(message)`:

- configuration errors: `tomuxError`, `sessionNameError`;
- `setupOneSession` throws ("Could not connect: …");
- `tomux.acquire` / `TomuxConnection.open` throws (the `TmuxVersionError` message, or "Could not start tmux: …");
- `bind` throws ("Could not attach to a tmux window: …").

Tabby's `ConnectableTerminalTabComponent` offers "Press any key to reconnect" only from `onSessionDestroyed`. `offerReconnection()` subscribes to `input$.pipe(first())` and reconnects when `!this.session?.open && this.reconnectOffered`. `initializeSession()` resets `reconnectOffered` to false. After a failed connect nothing offers again, so key presses go nowhere (diagnosis of 2026-11-30).

`TomuxConnection.open` (`src/tmux/connection.ts`) runs `checkTmuxVersion` → `readTmuxVersionRetryingEmpty` before it opens the control channel. An empty reply on a live session is retried once, and a second failure becomes `TmuxVersionError("no usable tmux …")`. `client.setVersion` is the only consumer of the version besides the minimum check, and no code reads `client.version` or `client.versionAtLeast` today.

If tmux were missing, `tmux -V 2>&1` would print `command not found` (non-empty), and the existing "no tmux" error covers it. The control channel is therefore only opened without a known version when the reply was empty. If that channel then fails, `init()` rejects with "tmux control connection ended while connecting (lost)". Whatever the shell printed on the PTY (for example `zsh:1: command not found: tmux`) is fed to the gateway and lost.

## Goals / Non-Goals

**Goals:**

- A tab whose connect failed can be retried with a key press, exactly like a tab that lost its connection.
- An empty `tmux -V` reply does not stop a connection to a working tmux.
- If tmux turns out to be unusable after an empty reply, the error shows what the host printed.

**Non-Goals:**

- Finding why `tmux -V` replies are lost (Tabby's russh client or the host). The warning keeps recording each case.
- Automatic reconnect without a key press, or retries with back-off.
- Changing Tabby's own reconnect flow or the "Lost the connection to tmux" path.

## Decisions

### D1. The failure decision is a pure function; the tab only acts on it

A new module `src/connectFailure.ts` exports a function that maps a failure stage (`'config' | 'ssh' | 'tmux' | 'attach'`) and the error to `{ message, offerReconnect }`. The messages are today's texts, moved unchanged. `offerReconnect` is false only for `'config'`. `connect()` calls one private method, `failConnect(stage, error)`. That method writes the message, and calls `this.offerReconnection()` when `offerReconnect` is true and the tab is not disposed. The write-then-offer step is `reportConnectFailure(tab, failure)` in the same module, which takes the tab's `disposed` flag, `writeError` and `offerReconnection` as a small interface, so the tab side of the requirement is unit tested too (code review).

*Why:* the tab component extends Tabby's `SSHTabComponent` and has no unit tests; building it in vitest would need most of Tabby. A pure function makes the spec's "offers / does not offer" testable, and keeps the four call sites from repeating the write-then-offer code.

*Alternative:* override `initializeSession` to offer on any rejection. Rejected: `connect()` does not reject on failure (it writes and returns), and configuration errors must not offer.

### D2. Use Tabby's `offerReconnection()` instead of an own key handler

`offerReconnection()` is a public method of `ConnectableTerminalTabComponent` in Tabby's typings (`node_modules/tabby-terminal/typings/api/connectableTerminalTab.component.d.ts`). It prints Tabby's translated "Press any key to reconnect" and calls `reconnect()`, which goes through `initializeSession` → `connectFlight` like the toolbar button. At this point `this.session` is the destroyed pane session or null, so its `!session.open` check passes. Because `initializeSession()` reset `reconnectOffered`, the offer is printed again after each failure.

*Why:* this is the same message and path as after a lost connection, with no new UI. It is public API, so it does not belong in `tabbyAdapter.ts`.

### D3. An empty version reply on a live session continues with the version unknown

`readTmuxVersionRetryingEmpty` is removed. In `checkTmuxVersion`, a `TmuxVersionNoOutputError` with `sessionDestroyed` false makes tomux warn `tmux -V gave no output, continuing without the tmux version (<diagnostics>)` and return `null` (unknown). `TomuxConnection.tmuxVersion` becomes `string | null`, and `client.setVersion` is skipped for `null`. Every other failure (timeout, refused exec, non-tmux output, too old, session destroyed) still throws `TmuxVersionError` as today.

*Why:* the reply carries no information, the version is not needed to run, and the retry failed in the very case that hurt. Dropping the retry keeps one path instead of two (team rule: no "just in case" fallbacks).

*Alternative:* keep the retry and continue only after a second empty reply. Rejected: it adds a round trip to the case that already fails often, and it gains nothing that is used.

*Alternative:* learn the version later through control mode (`display-message -p '#{version}'`). Not needed now, since nothing reads it. It can be added when a version-gated feature appears.

### D4. The connection keeps what the host printed before control mode

`TomuxConnection` keeps the text it receives on the control channel until the readiness probe has answered, bounded to the last 500 characters. Escape sequences (CSI, OSC, DCS introducer) and `\r` are removed and the text is trimmed. When `init()` fails because the connection ended, the error becomes `tmux control mode did not start (<state>); the host printed: "<text>"`, or `…; the host printed nothing`. If tmux's initial handshake was already seen, control mode did start and the text is protocol lines, so the error keeps its old wording `tmux control connection ended while connecting (<state>)`. When the bound on the raw text (four times 500 characters, room for the escape sequences) cuts it, it starts at the first line break after the cut, so a half escape sequence is not shown. Once ready, the buffer is dropped, so a working connection keeps no copy of the pane output.

*Why:* the gateway already ignores non-protocol text before the DCS introducer (requirement "Login banner before tmux starts"). Keeping a bounded copy in the connection leaves the parser unchanged.

*Alternative:* make the gateway collect unparsed lines. Rejected: it changes a parser ported from tmux-integrated for an error message only.

## Risks / Trade-offs

- [A tmux older than 2.1 whose `tmux -V` reply is lost connects without the version check] → control mode then fails on commands that tmux lacks, and the tab shows that error with a reconnect offer. tmux 2.1 is from 2015, and the check still runs whenever the reply arrives.
- [The pre-control-mode text may include a login banner or shell output] → it is shown only in a connect error, capped at 500 characters, and never in a working tab.
- [Pressing a key on a failed tab reconnects at once, even if the host is still unreachable] → each failure offers again, and there is no loop without a key press.
- [`offerReconnection` is Tabby API that could change] → it is in the public typings of the Tabby version tomux targets. A rename shows up as a typecheck error.

## Migration Plan

None. The change takes effect after the plugin update and a Tabby restart. To roll back, reinstall the previous build.

## Open Questions

- Does Tabby's own "Press any key to reconnect" line appear after the tomux error in the order the user expects? This is checked in the running-Tabby test (tasks).
