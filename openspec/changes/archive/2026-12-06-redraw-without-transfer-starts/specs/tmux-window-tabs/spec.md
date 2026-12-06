# Spec Delta

## ADDED Requirements

### Requirement: Redrawn history does not start file transfers
When a tomux tab draws a pane from a tmux capture (adopting its window, reconnecting, or following a new active pane), a trzsz transfer start marker (`::TRZSZ:TRANSFER:`) in the captured text SHALL NOT start a file transfer in Tabby, and the tab SHALL look the same as if the marker were drawn unchanged. Output the pane prints after the capture SHALL reach Tabby unchanged.

#### Scenario: Reconnecting a tab after a trzsz download
- **GIVEN** a pane whose history shows an earlier `tsz` download, including its `::TRZSZ:TRANSFER:S:...` line
- **WHEN** a tomux tab adopts or reconnects to that pane's window
- **THEN** the tab shows the `::TRZSZ:TRANSFER:S:...` line as before, no transfer starts, and typing reaches the pane

#### Scenario: Running tsz after the redraw
- **GIVEN** a tomux tab that has drawn its pane from a capture
- **WHEN** the user runs `tsz` in the pane and it prints its start marker
- **THEN** the marker reaches Tabby unchanged and the transfer starts

### Requirement: Output reaches Tabby in pieces of bounded size
A tomux tab SHALL pass pane output, including redraws from a capture, to Tabby in pieces of at most 16 KiB. Output longer than that SHALL be split at line ends; a single line longer than 16 KiB SHALL be split within the line, at a character boundary. Joined together, the pieces SHALL be the same output.

#### Scenario: Adopting a window with a long history
- **WHEN** a tomux tab adopts a window whose pane has 2,000 lines of history
- **THEN** every piece of output Tabby receives is at most 16 KiB, the history is split only at line ends, and Tabby's ZMODEM detection logs no error

#### Scenario: Adopting a window whose history has one very long line
- **WHEN** a tomux tab adopts a window whose history has a single line of 300 KB, such as a minified file printed with `cat` (the capture joins wrapped lines)
- **THEN** every piece of output Tabby receives is at most 16 KiB, no character is split between pieces, and Tabby's ZMODEM detection logs no error
