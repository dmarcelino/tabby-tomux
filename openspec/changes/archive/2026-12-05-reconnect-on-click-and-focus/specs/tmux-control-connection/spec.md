# Spec Delta

## ADDED Requirements

### Requirement: A click reconnects a disconnected tab
While a tomux tab offers Tabby's "Press any key to reconnect", a click with the primary mouse button in the tab's terminal area SHALL start a reconnect, as a key press does, whether or not the pane had mouse tracking on. A click that leaves text selected in the terminal SHALL NOT start a reconnect. Clicks outside the terminal area, such as on the toolbar, SHALL keep their own behaviour.

#### Scenario: Click after a lost connection
- **GIVEN** the connection dropped and a tomux tab in a plain shell shows "Press any key to reconnect"
- **WHEN** the host answers again and the user clicks in the tab's terminal area
- **THEN** the tab reconnects and shows its own tmux window again

#### Scenario: Selecting text does not reconnect
- **GIVEN** a tomux tab shows "Press any key to reconnect"
- **WHEN** the user drags across the terminal to select text and releases the button
- **THEN** the text stays selected and can be copied, and the tab does not reconnect

#### Scenario: Click on a failed connect
- **GIVEN** a tomux tab's connect failed and the tab shows the error followed by "Press any key to reconnect"
- **WHEN** the user clicks in the tab's terminal area
- **THEN** a new connect starts

#### Scenario: Click in a connected tab
- **WHEN** the user clicks in the terminal area of a connected tomux tab
- **THEN** no reconnect starts, and the click reaches the pane as before

### Requirement: Focusing a disconnected tab reconnects it
When a tomux tab that offers a reconnect gains focus, tomux SHALL start a reconnect, unless the user disconnected that tab by hand or focus-triggered reconnects for its host and session are waiting after a failure. A tab gains focus when it is selected, when it is the focused pane of a split, and when the Tabby window comes to the front while the tab is active.

#### Scenario: Switch to the other tabs after a drop
- **GIVEN** the network dropped while three tomux tabs of session `main` were open, and the user has reconnected the first one with a key press
- **WHEN** the user selects the second tab, then the third
- **THEN** each reconnects when it is selected and shows its own tmux window, with no key press

#### Scenario: Back to Tabby
- **GIVEN** the active tab is a tomux tab that shows "Press any key to reconnect", and the user switched to another application
- **WHEN** the host answers again and the user brings the Tabby window to the front
- **THEN** the tab reconnects

#### Scenario: Disconnected by hand
- **GIVEN** the user disconnected a tomux tab with Tabby's disconnect hotkey
- **WHEN** the user selects another tab and then selects this tab again
- **THEN** the tab stays disconnected until the user presses a key, clicks in it or clicks Reconnect

#### Scenario: Error a retry cannot fix
- **GIVEN** a tomux tab shows an invalid session name error without a reconnect offer
- **WHEN** the user selects that tab
- **THEN** no connect starts

### Requirement: Focus reconnects back off while connects fail
While connects of tomux tabs to the same host and tmux session keep failing, focus SHALL NOT start a reconnect until a wait has passed since the last failure: 2 s after one failure, doubling with each further failure, and at most 60 s. A successful connect to that host and session SHALL reset the wait. A click, a key press or the Reconnect button SHALL start a reconnect at once, whatever the wait.

#### Scenario: Host still unreachable
- **GIVEN** the host does not answer, and a focus-triggered reconnect of a tomux tab of session `main` failed
- **WHEN** the user selects another disconnected tab of `main` within 2 s
- **THEN** that tab does not start a connect and keeps its reconnect offer
- **AND** selecting it again after the 2 s have passed starts a connect

#### Scenario: Wait doubles up to one minute
- **WHEN** focus-triggered connects to the same host and session fail six times in a row
- **THEN** the waits after the first five failures are 2 s, 4 s, 8 s, 16 s and 32 s, and the wait after the sixth is 60 s

#### Scenario: Tabs failing together count once
- **GIVEN** no connect to session `main` has failed yet
- **WHEN** a split's two tomux tabs of `main` gain focus together, both start a connect, and both connects fail
- **THEN** the wait is 2 s, as after one failure

#### Scenario: Explicit reconnect skips the wait
- **GIVEN** focus-triggered reconnects for session `main` are waiting after a failure
- **WHEN** the user clicks in a disconnected tab of `main`
- **THEN** a connect starts at once

#### Scenario: Success resets the wait
- **GIVEN** connects to session `main` failed four times in a row
- **WHEN** a tab of `main` then connects, and a later drop leaves another tab of `main` disconnected
- **THEN** the first focus of that tab starts a connect at once

#### Scenario: No retries in the background
- **GIVEN** a tomux tab shows "Press any key to reconnect" and is not focused
- **WHEN** the wait passes and the user does nothing
- **THEN** no connect starts
