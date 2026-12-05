# Design

## Context

Tabby's `ConnectableTerminalTabComponent.offerReconnection()` (tabby-terminal) sets `reconnectOffered`, prints "Press any key to reconnect" and subscribes to `input$.pipe(first())`. On that first input it calls `reconnect()` if `!session?.open && reconnectOffered`. `input$` carries only what xterm emits through `onData`/`onBinary`, so a click counts as input only while the terminal has mouse tracking on. `src/paneRedraw.ts` restores the pane's mouse mode when the tab is redrawn, so after a drop a click reconnects or not depending on the program that ran in the pane.

Tabby offers a reconnect in three cases that matter here:

- a lost connection: `TomuxTabComponent` destroys the pane session, and `onSessionDestroyed()` calls `offerReconnection()` because `shouldTabBeDestroyedOnSessionClose()` returns false;
- a failed connect: `failConnect()` calls `offerReconnection()` through `reportConnectFailure()` (`src/connectFailure.ts`), except for configuration errors;
- a manual disconnect (Tabby's `disconnect-tab` hotkey): `disconnect()` sets `isDisconnectedByHand`, and `onSessionDestroyed()` offers a reconnect too.

`initializeSession()` resets `reconnectOffered` and `isDisconnectedByHand`. `TomuxTabComponent.initializeSession()` runs `connect()` through `connectFlight` (a `SingleFlight`), so a second reconnect while one is running joins it.

The tab already subscribes to `focused$` (`onFocused()`). Tabby's `AppService` emits it when a tab is selected, on every child when a split tab is selected, and on the active tab when the Tabby window regains focus (`hostWindow.windowFocused$`).

`SSHTabComponent` has a `@HostListener('click') onClick()` that closes the SFTP panel. Its host is the whole tab, toolbar included. `BaseTerminalTabComponent.content` is the element the terminal frontend is attached to, and `Frontend.getSelection()` returns the selected text. Both are public in Tabby's typings.

Connections are keyed by `connectionKey(profile, sessionName)` (`src/tmux/connectionRegistry.ts`). `TomuxService` holds the registry for the Tabby window.

## Goals / Non-Goals

**Goals:**

- The click and focus decisions and the backoff are pure code with unit tests. The tab component, which has no unit tests, only wires them up.
- One backoff per host and session, shared by every tab of that session in the Tabby window.

**Non-Goals:**

- Changing Tabby's own key-press path or its "Press any key to reconnect" text.
- Reconnecting without a click, key press or focus. In particular, a focused tab whose wait ends does not retry by itself.
- A profile option to turn the new behaviour off.
- Sharing the backoff between Tabby windows. Each window is its own renderer with its own `TomuxService`.

## Decisions

### D1. Click: a listener on the terminal element, not the tab host

The tab adds a `click` listener to `content` once the frontend is ready, and removes it on destroy. The listener reconnects when `shouldReconnectOnClick` returns true:

- primary button (`event.button === 0`);
- `reconnectOffered` is true and the session is not open;
- `frontend.getSelection()` is empty.

A drag that selects text still ends in a `click` event, so the empty-selection check is what lets text be copied. The first click of a double or triple click (which selects a word or a line) has nothing selected yet, so the decision waits 500 ms, about the usual double-click interval, and a further click (`event.detail > 1`) cancels the wait. That timing lives in `ReconnectClickGate` in `src/reconnectTriggers.ts`, unit tested with fake timers; the listener only passes clicks to it. If the pane had mouse tracking on, the same click also goes through Tabby's own `input$` path. Both call `reconnect()`, and `connectFlight` joins them into one connect. A click on the toolbar, the keyboard-interactive login prompt or the SFTP panel never reaches `content`. The manual-disconnect case reconnects on a click, as it does on a key press in Tabby.

*Alternative:* override the inherited `onClick()` host listener. Rejected: its host includes the toolbar, so a click on an empty part of the toolbar would reconnect. It is also a tabby-ssh internal that tomux would then depend on more.

*Alternative:* turn on mouse tracking while a reconnect is offered, so clicks reach `input$`. Rejected: it changes the terminal's modes behind the pane's back, and it disables text selection.

### D2. Focus: reconnect from `onFocused()` when `shouldReconnectOnFocus` allows it

`onFocused()` keeps its current work for a connected tab. For a disconnected tab it asks `shouldReconnectOnFocus`, which returns true when:

- `reconnectOffered` is true and the session is not open;
- `isDisconnectedByHand` is false;
- the tab is not disposed and no connect is running (`connectFlight.running`);
- the backoff for the tab's connection key allows an attempt now (D3).

Configuration errors offer no reconnect, so `reconnectOffered` is false and focus does nothing there.

A lost connection stays in the tab's `connection` field until the next connect, so `onFocused()` decides "disconnected" from `session.open`, not from `connection`.

Tabby's split container also calls `focus(tab)`, and so emits `focused$`, on every click in a pane, and on every mouse move when "focus follows mouse" is on (`SplitTabComponent.attachTabView`). Without a filter, the click at the end of a drag-select reconnected through focus, past D1's selection check (found in the running-Tabby test). `PointerFocusFilter` in `src/reconnectTriggers.ts` marks a click or mouse move from a capture-phase listener on the tab's host element (`BaseTerminalTabComponent.element`, public), which runs before the split container's own listener on that element. The mark lasts until the event's dispatch is over, and focus emitted meanwhile is left to the click rule. Selecting the tab, focusing a pane from the keyboard and Tabby's window focus emit focus without a pointer event in the tab, so they still reconnect. With "focus follows mouse", moving the pointer into a disconnected pane does not reconnect it; a click does.

*Alternative:* reconnect only when the tab goes from blurred to focused. Rejected: Tabby emits no blur on its tabs when its window loses focus, so coming back to Tabby would never reconnect.

### D3. Backoff per connection key, owned by `TomuxService`

A pure class, `ReconnectBackoff`, in a new module `src/reconnectBackoff.ts`, takes a clock (`() => number`) so tests control time. It keeps, per connection key, the number of consecutive failures and when the last one was recorded:

- `canTry(key)`: true if there is no failure, or if `min(2 s × 2^(n−1), 60 s)` has passed since the last failure (n = consecutive failures);
- `begin(key)`: returns an attempt holding the key's epoch, a counter bumped on every recorded failure and success;
- `failed(attempt)`: counts a failure only if the key's epoch has not moved since the attempt began, that is, no failure or success was recorded meanwhile. Tabs that fail in the same round (a split gaining focus, or several tabs trying while the host is down) then count once;
- `succeeded(key)`: resets the key's failure count.

`TomuxService` holds one instance, shared by all tabs. `connect()` works out the connection key before the SSH step (it needs only the profile and session name), calls `begin` at the start, `failed` from `failConnect()` for every stage except `config`, and `succeeded` once the tab is bound to its window. Every attempt records its outcome, explicit ones included, so a click that fails also lengthens the wait for focus. Only focus consults `canTry`.

*Why per key:* one SSH connection and one tmux connection serve every tab of a session. A wait per tab would let ten tabs make ten attempts in a row against a host that is down.

*Alternative:* a fixed cooldown. Rejected by the user in favour of a doubling wait capped at one minute.

### D4. Decisions as pure functions

`shouldReconnectOnClick(state)` and `shouldReconnectOnFocus(state)` live in a new module `src/reconnectTriggers.ts`. `shouldReconnectOnClick` takes button, selection, `reconnectOffered` and session open; `shouldReconnectOnFocus` takes `reconnectOffered`, session open, `isDisconnectedByHand`, disposed, connecting and whether the backoff allows an attempt. This follows `src/connectFailure.ts` (change recover-failed-connect, D1): the spec's "reconnects / does not" scenarios become unit tests without building the component in vitest.

## Risks / Trade-offs

- [Switching to a disconnected tab can bring up a password or keyboard-interactive prompt] → only on focus, which the user caused, and at most once per wait. The README says so.
- [A tab whose tmux window was closed meanwhile closes the moment the user selects it] → this is the existing "Window gone" behaviour of Reconnect, now reached by focus. The README says so.
- [A click meant to focus the terminal also reconnects] → that is the point of the change; a click that selects text is left alone.
- [`reconnectOffered`, `isDisconnectedByHand`, `content` and `getSelection()` are Tabby API that could change] → all are in the public typings of the targeted Tabby version, so a rename is a typecheck error. None of them is a hidden API, so `src/tabbyAdapter.ts` does not change.
- [A focused tab whose focus attempt failed does nothing more until the user acts] → by design (no background retries). The tab shows the error and the reconnect offer, and a click is enough.

## Migration Plan

None. The change takes effect after the plugin update and a Tabby restart. To roll back, reinstall the previous build.

## Open Questions

None left. The running-Tabby test answered the one about padding: a click on the padding around xterm reaches `content` and reconnects. A click on xterm's scrollbar fires no `click` event, so it does not reconnect, which is fine.
