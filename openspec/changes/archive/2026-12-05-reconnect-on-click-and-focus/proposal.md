# Proposal

## Why

When a tomux tab loses its connection, or a connect fails, Tabby prints "Press any key to reconnect" and only a key press (or the toolbar's Reconnect button) brings the tab back. A click in the tab does nothing, except when the program in the pane had mouse tracking on: then xterm turns the click into input and the tab reconnects. The same action works in one tab and not in another.

One SSH connection serves every tab of a session, so a network drop leaves all of them waiting for a key press. After the user brings one tab back, each of the others still needs its own key press, although the connection is already up again.

## What Changes

- A plain click in the terminal area of a tab that offers a reconnect starts a reconnect, as a key press does. A click that selects text does not, so text can still be copied from a disconnected tab.
- A tab that offers a reconnect reconnects when it gains focus: when it is selected, when it is the focused pane of a split, or when the Tabby window comes to the front while it is the active tab. It does not after the user disconnected it by hand.
- Focus-triggered reconnects back off while connects to the same host and tmux session keep failing: after one failure they wait 2 s, then 4 s, 8 s and so on, at most 60 s. A successful connect resets the wait. A click, a key press or the Reconnect button always tries at once.
- Nothing retries in the background: with no click, key press or focus, a disconnected tab stays as it is.
- README and website say that a click or switching to the tab also reconnects it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `tmux-control-connection`: adds requirements for reconnecting a disconnected tab with a click, reconnecting it when it gains focus, and backing off focus-triggered reconnects while connects keep failing. The existing requirements "Connection loss is visible and recoverable" and "A failed connect offers a reconnect" stay as they are; the new requirements apply wherever a reconnect is offered.

## Impact

- `src/components/tomuxTab.component.ts`: a click listener on the terminal area, a reconnect in the existing focus handler, and recording each connect's outcome for the backoff.
- New pure modules with unit tests for the click and focus decisions and for the backoff, shared by all tabs of a session through `TomuxService`.
- Uses only public members of Tabby's tab classes (`reconnectOffered`, `isDisconnectedByHand`, `focused$`, `content`, `frontend.getSelection()`); nothing new goes into `src/tabbyAdapter.ts`.
- `README.md` and the website pages that say "a key press or the Reconnect button" (`site/content/vs-windows-terminal.html`, `vs-termius.html`, `vs-iterm2.html`).
- No new dependencies, no profile options.
