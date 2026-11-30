# tmux-control-connection Specification

## Purpose

Connects tomux to a tmux session on a remote host in control mode, over Tabby's own SSH connection, and keeps exactly one healthy control connection per host and session for all of that session's tabs.

## Requirements

### Requirement: Control connection over Tabby's SSH connection
tomux SHALL reach tmux through the SSH connection Tabby opens for the configured SSH profile, reusing Tabby's authentication, keys, agent, jump hosts and host-key checks. tomux SHALL NOT spawn a local `ssh` process or implement its own SSH client.

#### Scenario: Connect with an SSH profile that uses a password
- **WHEN** the user opens a tomux tab whose SSH profile requires a password or keyboard-interactive answer
- **THEN** Tabby's normal SSH prompt is shown inside that tomux tab
- **AND** after the user answers, the tab connects to tmux without asking again for other tabs of the same session

#### Scenario: Connect with key or agent authentication
- **WHEN** the user opens a tomux tab whose SSH profile authenticates with a key or agent
- **THEN** tomux connects to tmux without showing any prompt

### Requirement: Attach to or create the named tmux session
tomux SHALL start tmux in control mode so that it attaches to the configured session if it exists and creates it if it does not, without the remote shell's prompt, banner or echo reaching the control-mode parser.

#### Scenario: Session already exists
- **WHEN** tomux connects and a tmux session with the configured name is running on the host
- **THEN** tomux attaches to that session and leaves its windows and running processes untouched

#### Scenario: Session does not exist
- **WHEN** tomux connects and no tmux session with the configured name exists
- **THEN** tomux creates the session and the session has exactly one window

#### Scenario: Login banner before tmux starts
- **WHEN** the remote host prints a message of the day or other text before tmux starts
- **THEN** that text is not treated as control-mode protocol and does not appear in any tomux tab

### Requirement: One shared connection per host and session
tomux SHALL keep at most one control connection per SSH host and tmux session name in a Tabby window, shared by all tomux tabs of that session. Concurrent requests for a connection that is still being established SHALL wait for and share that same attempt.

#### Scenario: Several tabs restored at once
- **WHEN** Tabby restores five tomux tabs of the same host and session at startup
- **THEN** tomux opens exactly one control connection and all five tabs use it

#### Scenario: Different sessions on the same host
- **WHEN** the user has tomux tabs for sessions `main` and `work` on the same host
- **THEN** tomux keeps one control connection for each session

### Requirement: Connection health check before reuse
Before reusing an existing control connection for a new tab, tomux SHALL confirm it still responds within a bounded time, and SHALL replace it with a new connection if it does not.

#### Scenario: Stale connection after laptop sleep
- **WHEN** the user opens a new tomux tab after the laptop resumed from sleep and the old control connection no longer responds
- **THEN** tomux discards the stale connection, reconnects, and the new tab works

### Requirement: Detach without killing on shutdown
When tomux stops using a control connection because Tabby is closing, the last tab of the session went away without a kill, or the user disconnects, tomux SHALL detach from tmux and SHALL NOT kill any tmux window or session.

#### Scenario: Tabby window closes
- **WHEN** the user closes the Tabby window that holds tomux tabs
- **THEN** every tmux window of the session is still running on the host afterwards

### Requirement: Connection loss is visible and recoverable
When the control connection or its SSH connection drops unexpectedly, tomux SHALL show every affected tab as disconnected, SHALL NOT kill any tmux window, and SHALL let the user reconnect so each tab re-attaches to its own tmux window.

#### Scenario: Network drop
- **WHEN** the network drops while three tomux tabs are open
- **THEN** all three tabs show that they are disconnected
- **AND** after reconnecting, each tab shows its own tmux window again with its scrollback

### Requirement: tmux session end closes its tabs
When the tmux session ends on the host (for example its last window exits or the session is killed elsewhere), tomux SHALL close the control connection and every tomux tab of that session.

#### Scenario: Last window exits
- **WHEN** the user types `exit` in the only window of a session
- **THEN** that tomux tab closes and the control connection is released

### Requirement: Faithful control-mode protocol handling
tomux SHALL match every command response to the command that produced it, including when several commands are sent in one write, SHALL report command errors to the caller, and SHALL decode pane output as bytes so that UTF-8 characters split across notifications and all escape sequences reach the terminal intact.

#### Scenario: Multi-byte character split across output notifications
- **WHEN** a program prints a multi-byte UTF-8 character whose bytes arrive in two separate output notifications
- **THEN** the character is displayed once and correctly

#### Scenario: Terminal query reply
- **WHEN** a program in the pane sends a cursor-position query and the terminal replies
- **THEN** the reply reaches the program unbroken, with its escape characters preserved

### Requirement: Minimum tmux version
tomux SHALL check the remote tmux version when connecting and SHALL refuse to connect, with a message naming the found and required versions, if it is older than the minimum version tomux supports.

#### Scenario: Old tmux
- **WHEN** the remote host has a tmux version older than the supported minimum
- **THEN** the tomux tab shows an error naming both versions and no control connection is kept open

### Requirement: Empty tmux version reply names its diagnostics
When `tmux -V` closes with no output, the warning in the log, and the error when the SSH session was destroyed, SHALL name the text the channel received on stderr, whether EOF arrived, how long the channel lived after the exec request, and whether the SSH session was destroyed while the check ran.

#### Scenario: Session destroyed before the channel closed
- **WHEN** the SSH session is destroyed and then the `tmux -V` channel closes with no output
- **THEN** the error ends with `SSH session destroyed: yes`, after the stderr text, the EOF state and the channel lifetime

#### Scenario: Warning on a live session
- **WHEN** `tmux -V` closes with no output while the SSH session stays alive
- **THEN** the warning in the log names the stderr text, the EOF state, the channel lifetime and `SSH session destroyed: no`

### Requirement: Version check gives up in time
The `tmux -V` check SHALL fail within its time limit (10 seconds) even when the SSH channel for it never opens or the exec request never answers. A channel that opens after the check gave up SHALL be closed.

#### Scenario: Channel never opens
- **WHEN** the SSH channel for `tmux -V` does not open within the time limit
- **THEN** the check fails with "did not answer in time", the tomux tab shows the "no usable tmux" error, and a channel that opens later is closed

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
