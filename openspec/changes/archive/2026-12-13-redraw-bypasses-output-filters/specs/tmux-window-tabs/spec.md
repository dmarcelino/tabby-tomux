# Spec Delta

## MODIFIED Requirements

### Requirement: Redrawn history does not start file transfers
When a tomux tab draws a pane from a tmux capture (adopting its window, reconnecting, or following a new active pane), the redraw SHALL NOT pass through the session's middleware chain, where Tabby and its plugins filter output (for example, trzsz and ZMODEM transfer detection). The redraw SHALL reach the session's output streams (`output$`, `binaryOutput$`) and the screen, with the captured text drawn as tmux captured it. A file transfer start marker in the captured text SHALL NOT start a file transfer. Output the pane prints after the capture SHALL pass through the middleware chain unchanged. Redraw output and later pane output SHALL reach the session's output streams in the order the pane session produced them, including output held while the session starts.

#### Scenario: Reconnecting a tab after a trzsz download
- **GIVEN** a pane whose history shows an earlier `tsz` download, including its `::TRZSZ:TRANSFER:S:...` line
- **WHEN** a tomux tab adopts or reconnects to that pane's window
- **THEN** the tab shows the `::TRZSZ:TRANSFER:S:...` line exactly as it was printed, no transfer starts, and typing reaches the pane

#### Scenario: Output filters don't see a redraw, listeners do
- **GIVEN** a tomux tab whose session has a middleware that records the output it is fed, and a subscriber to the session's `output$`
- **WHEN** the tab draws its pane from a capture
- **THEN** the middleware is not fed any of the redraw, and the subscriber and the screen receive all of it

#### Scenario: Running tsz after the redraw
- **GIVEN** a tomux tab that has drawn its pane from a capture
- **WHEN** the user runs `tsz` in the pane and it prints its start marker
- **THEN** the marker passes through the middleware chain unchanged and the transfer starts

#### Scenario: Pane prints while the tab adopts its window
- **GIVEN** a pane that prints output while a tomux tab adopts its window, before the session releases its first output
- **WHEN** the session releases its first output
- **THEN** the session's output streams receive the redraw first and then the output printed after the capture, each once
