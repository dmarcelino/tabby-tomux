## 1. Reconnect offer after a failed connect

- [x] 1.1 Write failing tests in `src/connectFailure.spec.ts` for "A failed connect offers a reconnect": the stages `ssh`, `tmux` and `attach` offer a reconnect, and `config` does not; the messages match today's texts ("Could not connect: …", the `TmuxVersionError` message or "Could not start tmux: …", "Could not attach to a tmux window: …")
- [x] 1.2 Add `src/connectFailure.ts` (design D1) and make the tests pass
- [x] 1.3 In `TomuxTabComponent.connect`, route every failure through one `failConnect(stage, error)` method that writes the message and calls `this.offerReconnection()` when the decision says so and the tab is not disposed (design D2); remove the per-site `writeError` calls

## 2. Empty `tmux -V` reply does not block the connection

- [x] 2.1 Replace the "retried once" tests in `src/tmux/connection.spec.ts` with failing tests for "Empty tmux version reply does not block the connection": an empty reply on a live session connects, `readTmuxVersion` ran once, and one warning names the diagnostics (also covers the modified "names its diagnostics" warning scenario); an empty reply with the session destroyed opens no channel and throws the "no usable tmux" `TmuxVersionError`
- [x] 2.2 Remove `readTmuxVersionRetryingEmpty`; make `checkTmuxVersion` return `null` and warn `tmux -V gave no output, continuing without the tmux version (<diagnostics>)` for an empty reply on a live session (design D3)
- [x] 2.3 Make `TomuxConnection.tmuxVersion` `string | null` and skip `client.setVersion` for `null`; update the callers that typecheck against it
- [x] 2.4 Check that `src/sshTransport.spec.ts` still covers the "Session destroyed before the channel closed" scenario unchanged, and update the comments in `src/tmux/transport.ts` and `connection.ts` that mention the retry

## 3. Control channel that ends before control mode

- [x] 3.1 Let `FakeTmux` script a control channel that prints text and closes (or closes silently) instead of starting control mode
- [x] 3.2 Write failing tests in `src/tmux/connection.spec.ts` for "Control channel that ends before control mode names what the host printed": an empty version reply, then a channel that prints `zsh:1: command not found: tmux` and closes, gives an error containing that text; a channel that closes silently gives an error saying the host printed nothing; text longer than 500 characters keeps only its last 500; escape sequences and `\r` are removed
- [x] 3.3 In `TomuxConnection`, keep the text received before the readiness probe answers (last 500 characters, cleaned), drop it once ready, and use it in the `init()` error (design D4); make the tests pass

## 4. Verification

- [x] 4.1 `npm run typecheck`, `npm test` and `npm run build` pass, with no new build warnings
- [ ] 4.2 In a running Tabby on Windows against the Mac: make a connect fail (for example, `tmux -V` empty through a temporary wrapper on the host's `PATH`, plus a control channel that cannot start), and check that the tab shows the error, then "Press any key to reconnect", and that a key press reconnects to the tab's own window once the wrapper is removed — **not done: dropped by the user on 2026-11-30** (no wrapper on the host; the unit tests cover this behaviour)
- [ ] 4.3 In a running Tabby: an empty `tmux -V` reply alone (wrapper answers empty once) connects the tab on the first try, with the warning in `log.txt` — **not done: dropped by the user on 2026-11-30** (no wrapper on the host; the unit tests cover this behaviour)
- [ ] 4.4 In a running Tabby: an invalid session name in a tomux profile shows the error without a reconnect offer
- [ ] 4.5 Record the results in `doc/TESTING.md` and remove the wrapper from the host
