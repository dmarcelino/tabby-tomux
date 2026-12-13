# Tasks

## 1. Backoff per host and session

- [x] 1.1 Write failing tests in `src/reconnectBackoff.spec.ts` for "Focus reconnects back off while connects fail", with a fake clock: no failure allows an attempt; waits of 2, 4, 8, 16 and 32 s after the first five failures and 60 s after the sixth and later; an attempt begun before the last recorded failure does not count again (two tabs failing together give a 2 s wait); `succeeded` resets the key; keys are independent
- [x] 1.2 Add `src/reconnectBackoff.ts` with `ReconnectBackoff` (`canTry`, `begin`, `failed`, `succeeded`, injected clock; design D3) and make the tests pass
- [x] 1.3 Give `TomuxService` one shared `ReconnectBackoff` instance, and check with `npm run typecheck` that the tab can reach it

## 2. Click and focus decisions

- [x] 2.1 Write failing tests in `src/reconnectTriggers.spec.ts`. For `shouldReconnectOnClick`: true for a primary-button click with no selection while a reconnect is offered and the session is closed; false for another button, a non-empty selection, no offer, or an open session. For `shouldReconnectOnFocus`: true while a reconnect is offered, the session is closed, the tab was not disconnected by hand, it is not disposed, no connect is running and the backoff allows it; false when any one of those does not hold (covers the "Disconnected by hand" and "Error a retry cannot fix" scenarios)
- [x] 2.2 Add `src/reconnectTriggers.ts` with both functions (design D4) and make the tests pass

## 3. Wire up the tab

- [x] 3.1 In `TomuxTabComponent.connect()`, compute the connection key before the SSH step, call `begin` at the start, `failed` from `failConnect()` for every stage except `config`, and `succeeded` once the tab is bound (design D3); check that `npm test` and `npm run typecheck` still pass
- [x] 3.2 Add a `click` listener on `content` once the frontend is ready, remove it on destroy, and call `reconnect()` when `shouldReconnectOnClick` allows it (design D1); check that `npm run typecheck` passes
- [x] 3.3 In `onFocused()`, for a disconnected tab call `reconnect()` when `shouldReconnectOnFocus` allows it, and keep today's work for a connected tab (design D2); check that `npm run typecheck` passes

## 4. Documentation

- [x] 4.1 In `README.md`, describe what happens when the connection drops: the tab says so, and a key press, a click in the tab, switching to the tab or Reconnect brings it back; focus waits after failed attempts (2 s doubling to 1 min) and never retries in the background; switching to a tab can ask for the password, and a tab whose window was closed meanwhile closes when selected. Check the wording against the spec
- [x] 4.2 Update the website rows that say "a key press or the Reconnect button" (`site/content/vs-windows-terminal.html`, `vs-termius.html`, `vs-iterm2.html`) to mention a click and switching to the tab, keeping the Termius comparison accurate (tomux still doesn't reconnect in the background); check that `npm run site` builds and `npm test` passes `site/site.spec.ts`

## 5. Verification

- [x] 5.1 `npm run typecheck`, `npm test`, `npm run build` and `npm run check:package` pass, with no new build warnings
- [x] 5.2 In a running Tabby against a real tmux: drop the connection with three tabs open; a click in a plain-shell tab reconnects it; selecting text in a disconnected tab does not; selecting each other tab reconnects it; bringing Tabby to the front reconnects the active tab; a tab disconnected with the hotkey stays disconnected on focus. Also check the design's open question (clicks on the terminal padding) — done on macOS on 2026-12-05 with the demo harness; bringing Tabby to the front was simulated with the active tab's `emitFocused()` (what Tabby calls on window focus), because macOS would not give the test window real focus. The run found the drag-select bug fixed by `PointerFocusFilter` (design D2)
- [x] 5.3 In a running Tabby with the host unreachable: focus attempts wait 2 s, 4 s, 8 s… between tries (seen in `log.txt`), a click tries at once, and once the host answers a success resets the wait
- [x] 5.4 Record the results of 5.2 and 5.3 in `doc/TESTING.md`
