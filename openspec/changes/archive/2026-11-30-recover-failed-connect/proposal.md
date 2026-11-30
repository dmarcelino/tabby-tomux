## Why

After a Windows laptop woke from sleep, a tomux tab lost its connection. Tabby offered "Press any key to reconnect" and the user pressed a key, but the reconnect failed. tomux showed the error and then ignored every key: only Reconnect in the menu or toolbar brought the tab back. The cause is in tomux. `connect()` writes the error and returns without a session. Tabby's one-shot "press any key" listener was used up by the first key press, and nothing offers it again.

The reconnect failed because `tmux -V` came back empty twice on the new SSH session. Tabby's log shows 5 empty replies in about 53 new connections, always on the first channel of a freshly logged-in session, at Tabby startup or after a resume. The Mac's sshd log shows nothing wrong on the host. The cause is not found, but an empty reply says nothing about the host's tmux. tomux should not refuse to connect because of it.

## What Changes

- After any failed connect that a retry can fix, the tab shows the error and then "Press any key to reconnect". A key press starts a new connect, as it does after a lost connection. This covers a failed SSH login, a failed tmux start (including the version check) and a failure to attach to a window. Configuration errors (an invalid session name, a profile error) are shown without the offer, since a retry cannot fix them.
- An empty `tmux -V` reply on a live SSH session no longer stops the connection. tomux logs a warning with the diagnostics and opens the control channel with the tmux version unknown. The minimum-version check is skipped in that case.
- **BREAKING (behaviour):** the one retry of an empty `tmux -V` reply is removed. With the connection no longer depending on the reply, the retry only adds a round trip.
- When the control channel ends before control mode starts, the error names the text the host printed on it (for example `zsh:1: command not found: tmux`). If tmux is missing, the user sees that instead of a bare "ended while connecting (lost)".
- An empty `tmux -V` reply while the SSH session was destroyed still fails the connect as today, and the tab now offers a reconnect.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `tmux-control-connection`:
  - Added: a failed connect offers a reconnect on any key.
  - Added: an empty `tmux -V` reply does not block the connection.
  - Added: a control channel that ends before control mode names what the host printed.
  - Removed: "Empty tmux version reply is retried once".
  - Modified: "Empty tmux version reply names its diagnostics" now applies to the warning in the log, and to the error when the SSH session was destroyed.

## Impact

- Code: `src/components/tomuxTab.component.ts` (failure handling in `connect()`), a new small module for the failure decision so it can be unit tested, `src/tmux/connection.ts` (`checkTmuxVersion` and `readTmuxVersionRetryingEmpty`; keeping the text printed before control mode for the error), `src/tmux/fakeTmux.testing.ts` (a control channel that prints text and closes before control mode).
- Tests: `src/tmux/connection.spec.ts`, a spec for the new failure module.
- `doc/TESTING.md`: results of the check in a running Tabby.
- No dependency, configuration or API changes.
- Risk: a host with tmux older than 2.1 whose `tmux -V` reply is lost would connect without the version check. tomux's control mode then fails on the first `refresh-client -C`. This is rare (tmux 2.1 is from 2015) and the version check still runs whenever the reply arrives.
