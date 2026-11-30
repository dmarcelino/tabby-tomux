## ADDED Requirements

### Requirement: A failed connect offers a reconnect
When a tomux tab fails to connect for a reason a retry can fix, tomux SHALL show the error in the tab and then offer Tabby's "Press any key to reconnect", so the next key press starts a new connect. This SHALL hold for the first connect of a tab and for every reconnect, and for these failures: the SSH connection could not be set up, the tmux connection could not be opened (including a failed version check), and no tmux window could be attached. A configuration error that a retry cannot fix (an invalid session name, or an error in the tomux profile) SHALL be shown without the offer.

#### Scenario: Reconnect fails, then a key press succeeds
- **WHEN** a tab that lost its connection is reconnected with a key press, the new connect fails while opening the tmux connection, and the user presses a key again once the host answers
- **THEN** the tab shows the error followed by "Press any key to reconnect", and the second key press connects the tab to its own tmux window

#### Scenario: SSH login fails
- **WHEN** a tomux tab's connect fails because the SSH connection cannot be set up
- **THEN** the tab shows the error followed by "Press any key to reconnect"

#### Scenario: Invalid session name
- **WHEN** a tomux tab's profile names a tmux session that is not a valid session name
- **THEN** the tab shows the session name error and does not offer a reconnect

### Requirement: Empty tmux version reply does not block the connection
When the `tmux -V` check closes its channel with no output while the SSH session is still alive, tomux SHALL log a warning naming the check's diagnostics and SHALL open the control channel with the tmux version unknown, skipping the minimum-version check. tomux SHALL NOT run `tmux -V` again. When the SSH session was destroyed while the check ran, the connect SHALL fail with the "no usable tmux" error as before.

#### Scenario: Empty reply on a live session
- **WHEN** `tmux -V` closes with no output, the SSH session is still alive, and tmux starts in control mode
- **THEN** the connection opens as normal, `tmux -V` ran once, and the log has a warning with the check's diagnostics

#### Scenario: SSH session destroyed during the check
- **WHEN** `tmux -V` closes with no output and the SSH session was destroyed while it ran
- **THEN** no control channel is opened and the tomux tab shows the "no usable tmux" error

### Requirement: Control channel that ends before control mode names what the host printed
When the control channel ends before tmux control mode starts, the connect error SHALL include the text the host printed on that channel, with escape sequences removed and limited to its last 500 characters. When the host printed nothing, the error SHALL say so.

#### Scenario: tmux not installed
- **WHEN** the `tmux -V` reply was empty and the control channel prints `zsh:1: command not found: tmux` and closes
- **THEN** the tomux tab's error contains `zsh:1: command not found: tmux`

#### Scenario: Channel closes silently
- **WHEN** the control channel closes before control mode starts without printing anything
- **THEN** the tomux tab's error says the host printed nothing

## MODIFIED Requirements

### Requirement: Empty tmux version reply names its diagnostics
When `tmux -V` closes with no output, the warning in the log, and the error when the SSH session was destroyed, SHALL name the text the channel received on stderr, whether EOF arrived, how long the channel lived after the exec request, and whether the SSH session was destroyed while the check ran.

#### Scenario: Session destroyed before the channel closed
- **WHEN** the SSH session is destroyed and then the `tmux -V` channel closes with no output
- **THEN** the error ends with `SSH session destroyed: yes`, after the stderr text, the EOF state and the channel lifetime

#### Scenario: Warning on a live session
- **WHEN** `tmux -V` closes with no output while the SSH session stays alive
- **THEN** the warning in the log names the stderr text, the EOF state, the channel lifetime and `SSH session destroyed: no`

## REMOVED Requirements

### Requirement: Empty tmux version reply is retried once
**Reason**: An empty reply no longer blocks the connection (see "Empty tmux version reply does not block the connection"), so a second `tmux -V` only adds a round trip. On 2026-11-30 the retry also came back empty, while a new SSH session to the same host worked seconds later.
**Migration**: None. The warning in the log still records each empty reply.
