# Testing notes

## Reliability pass (task 10.1), 2026-11-22

Setup: Tabby 1.0.238 on macOS. The test host runs Debian 13 with tmux 3.5a and is reached through an SSH port forward (see README, "Test host"). Tabby was driven through its DevTools port, and each result was checked on the host with `tmux list-windows` / `tmux list-clients`.

| Check | Result |
|---|---|
| **Heavy output:** `yes \| head -c 50M` in one tab | Finished in 28 s (about 1.8 MB/s through the port forward). Both that tab and another tab responded normally afterwards. No flow control (`pause-after`) was needed at this rate. |
| **Network drop:** port forward killed with 8 tabs open | All 8 tabs said "Lost the connection to tmux". The host kept all 8 windows, with 0 clients attached. After the forward was restored, Reconnect brought each tab back to its own window with its scrollback, with 1 client, 8 windows and no extra tabs. |
| **11 windows restored:** quit and relaunch | 11 tabs, all bound to 11 distinct windows. The window count stayed at 11, and each session had one client. Showing all 11 tabs took about 14 s. |
| **Eight tabs restored** (task 9.3) | 8 tabs, 8 windows before and after, **one** shared SSH connection. The password-prompt part was checked on Windows on 2026-11-23 (see below). |
| **Two Tabby windows on one session** | The second window shows every window of the session (a known limitation), so the host had 2 clients. Closing the second window killed nothing: 11 windows remained, and the main window's 11 tabs stayed live. |
| **Laptop sleep and resume** | Not tested in this setup. It was checked on Windows on 2026-11-23 (see below). |

## Behaviour checks done against the test host

These cover tasks 7.x, 8.x and 9.x in `openspec/changes/archive/2026-11-23-add-tomux-plugin/tasks.md`:
- **Typing:** `echo "a b  c é"` arrived with the double space and the `é`. The up arrow recalled history. A 118 KB paste with UTF-8, quotes and `$` arrived byte for byte, with a matching md5.
- **Opening the profile:**
  - A new session gets exactly one window, bound to the tab.
  - An existing session's lowest window binds, and the others open as extra tabs.
  - `+` and the new-tab hotkey with a tomux default profile each create one window and one tab.
  - A window created from another client opens one tab.
- **Closing:**
  - A user close kills only that window.
  - Quitting Tabby keeps every window.
  - Restart keeps the window. Duplicate creates a new one. Reopen-closed creates a new one.
- **Restore:**
  - Order is kept, and each window's history is shown once.
  - Tabs not yet shown keep their window reserved.
  - A window killed while Tabby was closed does not come back, and a window created meanwhile opens as an extra tab.
- **Resize and focus:**
  - tmux's window size matched the tab after each window resize (132×39, 90×25, 120×35).
  - tmux's current window follows the focused tab.
- **Renames:** tmux to tab, tab to tmux (Tabby's custom title is cleared afterwards), and two quick renames ending on the second.
- **Shared SSH connection:** closing a plain SSH tab that shared the connection left tomux connected.

## Windows checks (tasks 3.1, 9.3 and 10.1), 2026-11-23

Setup: Tabby 1.0.238 on Windows (ARM64), plugin copied into `%APPDATA%\tabby\plugins\node_modules`. The user ran these checks by hand and reported that both passed. Tabby's `log.txt` shows the restores.

| Check | Expected result (passed) |
|---|---|
| **Password login inside a tomux tab** (task 3.1): a tomux profile on an SSH profile with authentication method "Password" and no saved password | Tabby's password prompt appears inside the tomux tab. After the password, the tmux window shows a shell and typed commands run. |
| **Eight tabs of a password profile restored** (task 9.3): 8 windows in a separate session, quit and relaunch | One password prompt for all 8 tabs. The session still has 8 windows and one client. |
| **Laptop sleep and resume** (task 10.1): Windows put to sleep for a few minutes with tomux tabs open | The tabs either stay live or offer a reconnect. A key press brings each one back to its own window, with the same window count, one client and no extra tabs. |

Everyday use on Windows over several days also covered restoring tabs after a restart (logged with sizes, captures and screen state since PR #2), opening new windows and typing.

## Not yet verified

- The heavy-output, network-drop, 11-window and two-Tabby-window checks of the 2026-11-22 reliability pass were run on macOS only.

## Tabby version check (task 10.2), 2026-11-22

The newest Tabby build on GitHub releases is v1.0.238 (2026-10-07). Tabby publishes no separate nightly release, and the newest npm typings are older (1.0.231-nightly.0). Everything above ran on 1.0.238. The plugin loads, and the behaviour spikes 2 and 3 checked (the SSH-tab subclass login, close detection on user close, quit and window close) passed with the final code. Re-run this file's checks when a newer Tabby ships.

## Code-review fixes (18 findings), 2026-11-22

Unit tests were added for each fix (275 tests in total). Then these end-to-end checks ran in Tabby 1.0.238 against the test host:

| Item | Check | Result |
|---|---|---|
| 1 | A failed command inside a `;` line | Confirmed against real tmux 3.8 that tmux skips the rest of the line. The gateway now settles the skipped commands at once (unit tests). |
| 2 | Close a tab while it is still connecting | Its connection reference was released (count back to 1). No window was left claimed. |
| 3 | `+` on a connected session | The new window's first prompt shows without typing. |
| 4 | Open a tab during a 400 KB paste | The same connection was reused, and the paste arrived intact (md5 match) with 1 client. |
| 5 | Shift+F3 and Ctrl+F3 into `cat -v` | Shows `^[[1;2R^[[1;5R`. |
| 6 | Raw mode `printf 'ABC\nDEF'` | `DEF` is printed under column 3, not at column 0. |
| 8 | Window renamed to `build\|test` | The title is correct and other tabs keep working. |
| 10 | Network drop, then reconnect ONE tab and wait 9 s | No extra tabs. After all reconnect: 12 tabs on 12 distinct windows, 1 client. |
| 11 | Network drop | The tab shows "Press any key to reconnect", and a key press reconnects it to the same window. |
| 12 | `detach-on-destroy off`, last window of a session killed | tmux moved tomux's client to another session. tomux dropped that client and closed the session's tabs. The other session was untouched. |
| 13 | Re-adopt a window printing every 10 ms | 1,084 lines on screen, with no duplicates or gaps across the snapshot boundary. |
| 14 | `+` after a split pane was closed with close-pane, leaving its window unclaimed | A new window was created and the leftover was not taken. |
| 16 | Rename a split with the right pane focused | Only the right pane's window was renamed. |

Items 7 (SSH channel cleanup), 9 (no hang after the connection ends), 15 (title echo), 17 (reopen is not closed) and 18 (failed claim) are covered by unit tests only.

tomux now logs every tmux window it kills, with the reason, in Tabby's `log.txt`. Two windows of the test session disappeared at an unknown point between earlier runs. Repeating the suspect sequence (restore, a second Tabby window, closing it, quitting) killed nothing. The likeliest cause is tabs closed by hand while Tabby was open on screen, which kills by design.

## Program titles (change show-app-titles, task 5.2), 2026-11-22

Setup as in the reliability pass: Tabby 1.0.238 on macOS, test host with tmux 3.5a, Tabby driven through its DevTools port with `TOMUX_DEV=1`. Claude Code is not installed on the test host, so program titles were set with `printf '\033]0;<title>\007'`, the sequence Claude Code and shell prompts use. The host's bash prompt sets no title inside tmux.

| Check | Result |
|---|---|
| Program title on an unnamed window | The tab and its split container showed `fix login bug`. The tmux window name stayed `tmux:15`. An empty title returned the tab to `tmux:15`. |
| A name given in tmux | `rename-window api2` showed `api2`, and a later program title did not replace it. Renaming back to `tmux:15` in tmux showed the latest program title again. |
| Tabby rename to the shown program title | Renamed the tmux window to `fix login bug`, cleared Tabby's custom title, and later program titles no longer changed the tab. **Failed at first**: `titleChange$` drops a custom title equal to the title shown. Fixed by also listening to `recoveryStateChangedHint$`, then passed. |
| Tabby rename to `tmux:15` | The tab followed the program title again. |
| Reconnect | The tab came back to the same window with the same title. |
| Restart | A restored tab not yet shown, whose pane title had been changed in tmux while it was not attached, showed that title when first shown. |
| Pane switch inside tmux | `split-window`: the untitled new pane showed `tmux:15`. A title set there showed. `select-pane` between the panes switched between the two titles, and `kill-pane` went back to the remaining pane's title. |
| "Disable dynamic tab title" on the tomux profile | A tab from the profile and a tab for a window created with `new-window` in tmux both ignored program titles. Turning the toggle off again made the open tab show titles without a reconnect. |
| Tabby split with two tomux panes | Each pane showed its own program title. The container showed both, focused pane first: `right job \| left job`. |

Found while testing, not caused by this change: a restored tab that is never shown during a Tabby session saves a recovery token without its window, because `getRecoveryToken` reads `windowId`, which is set only on binding. After a second restart such tabs have no window, so tomux treats their windows as unclaimed and opens duplicate tabs for them, while the old tabs would create new windows when shown. Restarting twice in this session left 14 such tabs, which were closed by hand. No tmux window was lost.

### Code-review fixes (task 6.6), 2026-11-22

Same setup, with the review fixes loaded.

| Check | Result |
|---|---|
| Pane switch while the old pane keeps printing titles (a loop setting `busy <n>` every 50 ms) | 10 switches each way: every switch to the untitled pane showed `tmux:12`, and every switch back showed `busy …`. The pane-switch marker never appeared as a title. |
| Split of a tomux pane and a local shell, renamed `work` with the local shell focused, then the tomux pane focused and "Split right" | The split kept `work`, and the tmux window stayed `tmux:15`. The new pane's window stayed `tmux:16`. |
| Split of two tomux panes showing `left job \| right job`, rename confirmed unedited | No window was renamed (`tmux:17`, `tmux:18`). The custom title was cleared, so the split still showed the joined titles. |
| Lone tab, rename confirmed on the shown program title | Still pins it: the window was renamed `pin me`. |

The repeated restarts of another test run in the meantime had left 28 tabs without a window (issue #1). They were closed, and every remaining tab was shown once so its window is saved on the next quit. One window of the test session was removed outside tomux during that run.

### Windows, macOS host with Claude Code, 2026-11-23

Setup: Tabby 1.0.238 on Windows (ARM64), plugin copied into `%APPDATA%\tabby\plugins\node_modules`. The test host runs macOS with tmux 3.8, bash 5 and Claude Code 2.1.330. Tmux titles were read with `display -p '#{host}|#{pane_title}'`, and the bytes Claude Code writes were recorded with `pipe-pane` in a separate tmux server.

| Check | Result |
|---|---|
| Restore after a restart | Three tabs restored to their windows. Panes created before the host was renamed showed the old host name: their `#{pane_title}` is the old name and `#{host}` the new one (the known limitation in design.md). |
| New pane | `#{pane_title}` equals `#{host}`, so the tab shows `tmux:<n>`. |
| Claude Code start and exit | Claude Code sets `OSC 0 "✳ Claude Code"` when it starts and an empty `OSC 0` when it exits; it uses no title stack. A title set before it (`foo`) is not restored: tmux's pane title is empty afterwards and the tab shows `tmux:<n>`, as the spec says. |
| Shell prompt that sets the folder as title (bash `PS1` with `\e]2;\W\a` when `$TERM` is `tmux*`) | Every tab showed its current folder. After Claude Code exited, the next prompt set the folder again. The panes with the old host name changed to their folder after their shell was restarted. |
| Claude Code's working indicator | Inside tmux Claude Code only ever sets `✳ <topic>`, so the tab cannot show when it is working. With `TMUX` unset it alternates `◐`/`◑` while working and sets `✳` when done, whatever `TERM` is. With `TMUX` set and `TERM=xterm-256color` it again sends only `✳`. Claude Code decides this from `$TMUX`, not tomux. |
| Claude Code started with `TMUX` unset in tomux tabs (a shell alias `env -u TMUX -u TMUX_PANE claude` inside tmux) | The tab showed `◐`/`◑` while Claude Code worked and `✳` when it was done. |

## SSH toolbar, SFTP and ports (change add-ssh-toolbar), 2026-11-22

Tabby 1.0.238 on macOS, test host Debian 13 with tmux 3.5a reached through a local port forward. Tabby was driven through its DevTools port, with the plugin linked to the change's branch. Results were checked in the DOM and on the host with `tmux list-windows` / `tmux list-clients`.

| Check | Result |
|---|---|
| Toolbar, connected | A green dot, `user@host:port` followed by the session name, then Reconnect, SFTP, Ports and Unpin. No working-directory tip. |
| Toolbar, connection lost | A red dot, and only Reconnect and Unpin. |
| Unpin / pin | Unpin hides the toolbar and shows Tabby's pin button. Pinning shows it again. |
| SFTP from the toolbar, after `cd /var/log` | The panel opens in `/var/log`, with no new login. |
| SFTP from the tab menu ("Open SFTP panel") and the `open-sftp` hotkey | Both open the panel, in `/var/log`. |
| Closing the panel | A click inside it keeps it open. A click on the terminal, its close button, and a lost connection each close it. It is removed from the page within about 150 ms. |
| tmux window during SFTP use | `capture-pane` before and after was identical: nothing was typed into the pane. |
| "Copy current path" in the tab menu | Present, and it copied `/var/log`. |
| Ports dialog | Opens for the tab's SSH session. A local forward 127.0.0.1:18080 → localhost:22 answered with the host's SSH banner. A second tomux tab of the session listed it, and removing it there closed the port. |
| Reconnect while connected | Same window and the same tmux connection. History is shown once. Another tab kept receiving output, and no windows were added or removed. |
| Reconnect after the connection was lost | Logs in again, on a new connection, and shows the same window. No windows were added or removed. |
| Reconnect after the window was killed while disconnected | The tab closes ("no longer exists"), and no window is created. |

Two bugs were found and fixed in this run. The panel stayed on the page when Tabby's window was in the background (its removal waited on an animation that Chromium hardly runs then). It also stayed after a lost connection (the removal ran outside Angular's zone).

Not tested:
- Uploading and downloading a file in the SFTP panel. Both use native file dialogs, which DevTools can't operate.
- Forwarded ports set in the SSH profile. The test profile has none, and Tabby's own SSH session applies them unchanged.

A code review afterwards found 12 more issues, fixed with unit tests (318 tests in total) but **not yet re-checked in a running Tabby**:
- the SFTP file list didn't scroll;
- Reconnect could close the tab (after `exit`, or with the profile set to close on session end);
- a double-click on Reconnect connected twice and left tmux's client attached;
- Reconnect appended the history again unless the profile clears service messages;
- the toolbar could show a lost tab as connected;
- smaller items listed in the change's design (T2–T4, T6).

The remaining checks are in tasks 3.4 and 4.2 of the change.

### Windows, after the code-review fixes (tasks 3.4 and 4.2), 2026-11-23

Setup: Tabby 1.0.238 on Windows (ARM64), plugin built from the change's branch (375 unit tests) and copied into `%APPDATA%\tabby\plugins\node_modules`. Tabby's `log.txt` shows `tomux plugin loaded`. The user ran these checks by hand and reported that all of them passed.

| Check | Expected result (passed) |
|---|---|
| Toolbar, connected | Connection dot, `user@host:port` and the session name, Reconnect, SFTP and Ports. |
| SFTP from the toolbar, the tab menu ("Open SFTP panel") and the `open-sftp` hotkey, after a `cd` | The panel opens in the shell's folder, with no new login. |
| Closing the panel | Its close button and a click on the terminal close it. |
| File list in a long folder such as `/usr/bin` | The list scrolls. |
| Upload and download one file | Both work through Windows' native file dialogs. |
| tmux window during SFTP use | Nothing is typed into the window. |
| "Copy current path" in the tab menu | Present, and copies the shell's folder. |
| Reconnect after `exit` in a nested shell, and with the profile set to close on session end | The tab stays open and shows its window again. |

Still not checked after the code-review fixes (task 4.2):
- A double-click on Reconnect leaves one tmux client attached, and closing every tab detaches it.
- With "clear service messages on connect" off, the history appears once after Reconnect.
- After a dropped connection, the pinned toolbar turns red without other input.
- Forwarded ports set in the SSH profile are active and listed in the Ports dialog.
- Ports and the basic Reconnect cases were not repeated on Windows. The macOS run above covers them on the code before the review fixes.

Found while testing, not part of this change (issue #1): a restored tab that is never shown saves a recovery token without its window id. After a second restart it no longer reserves its window, so tomux opens an extra tab for that window, and showing the restored tab later creates a new window.

## Home and End in application cursor mode (change fix-app-cursor-home-end, task 3.2), 2026-11-25

The user tested the fix by hand in a running Tabby and reported that the Home and End keys work. The report did not name the Tabby version, the host or the programs used, and did not mention the arrow keys, so the arrow scenario in the change's spec is covered by unit tests only.

## `+` follows the active tab (change plus-follows-active-tab, tasks 3.1–3.3), 2026-11-25

Setup: Tabby 1.0.238 on macOS (arm64), plugin built from the change's branch (389 unit tests), started with `TOMUX_DEV=1`. The test host runs Debian 13 with tmux 3.5a, reached through the SSH port forward. Default profile: the tomux profile for session `tomux-e2e`, given a red tab colour for these checks. A second tomux profile, with no colour, uses session `tomux-fresh` on the same host. Tabby was driven through its DevTools port. `+` was the real tab-bar button, and the new-tab hotkey was a real `⌘-T` key event. Choosing a profile "from the selector" called `ProfilesService.openNewTabForProfile` inside Angular's zone, as the selector's own callback does. The selector UI itself was not clicked. Every result was checked on the host with `tmux list-windows -a` and `tmux list-clients`.

| Check | Result |
|---|---|
| Profile tomux receives on `+` (3.1) | `id` is the default profile's id (`tomux:e2e`). |
| `+` on a non-tomux tab, default session connected | New window in the default session, tab not followed. |
| `+` on a tab of the default session | New window in that session. |
| Choosing the other profile while a default-session tab is active | Opens the other profile's session, not the active tab's. |
| `+` on a `tomux-fresh` tab | New window in `tomux-fresh`, one client. The tab shows `tomux-fresh` (not the default's name) until tmux names the window, and has no colour bar (3.3). |
| Choosing the default profile while a `tomux-fresh` tab is active | New window in `tomux-fresh`, as with `+`. |
| `⌘-T` with the focused pane of a two-pane split on `tomux-fresh` | New window in `tomux-fresh`. Every Tabby tab is a split container, so this path runs on every `+`. |
| Session name changed to `tomux-fresh2` in the profile, `+` on an older `tomux-fresh` tab | New window in `tomux-fresh`. No `tomux-fresh2` session was created. |
| `+` on a tab whose SSH profile is missing | Falls back to the default session, with the default's colour. |
| `+` on a disconnected `tomux-fresh` tab (tmux client killed with `kill -9`) | New tab in `tomux-fresh` bound to a newly created window. The disconnected tabs' windows were not taken and got no extra tabs. |
| Second Tabby window showing only `tomux-fresh`, `+` with a `tomux-fresh` tab active (the reported problem) | Exactly one new tab in that window, for a new `tomux-fresh` window. No tab opened for `tomux-e2e`'s windows, and `tomux-e2e` kept its single client. |
| Same window, `+` with its Welcome tab active | Tabs opened for all three `tomux-e2e` windows (first open in that window; out of scope, stated in the README). |
| **New terminal** from the menu of an inactive `tomux-e2e` tab while a `tomux-fresh` tab is active | New window in `tomux-fresh`: it follows the active tab, not the tab whose menu was used (stated in the README). |

Found and fixed during this run: a followed tab got colour `''` instead of none, because a profile's config proxy reads an unset colour as `''`. It now treats any empty value as none, as Tabby does.

Seen but outside this change: detaching a session's control client from the host (`tmux detach-client`) closes all of that session's tabs, because tmux sends `%exit`. The windows keep running. The test used `kill -9` on the client instead, to get a lost connection.

Not run: clicking the profile selector UI itself, and checks on Windows or Linux.

### Code-review fixes (task 5.4), 2026-11-25

Same setup (Tabby 1.0.238 on macOS, Debian 13 test host with tmux 3.5a, driven through DevTools). Two extra tomux profiles were added for this run and removed afterwards.

| Check | Result |
|---|---|
| A tab of a tomux profile that was deleted after the tab opened, `+` | Falls back to the default session. |
| A tab whose session name is `a.b` (shows "tmux does not allow "." in session names."), `+` | Falls back to the default session. |
| Tabby's **Switch profile** to the default profile on the only tab of `tomux-fresh` (Tabby's own `switchTabProfile`, with the profile picker stubbed to return the default) | Before the fix: the replacement followed the replaced tab into `tomux-fresh` on a new window. After the fix (design D6): the replacement opens on a new window in the default session. The replaced tab's window keeps running: Tabby destroys the old tab without a user close, so tomux does not kill its window. |
| Switch profile to the default on the focused pane of a two-pane `tomux-fresh` split | That pane becomes a tab on the default session. The other pane is unchanged. |
| After the fix: `+`, `⌘-T`, and `+` from a pane of a two-pane split, each on a `tomux-fresh` tab | Each still follows: one new window in `tomux-fresh`. |

## Text style after a restored screen (change reset-style-after-snapshot, task 3.2), 2026-11-26

Setup: Tabby 1.0.238 on macOS, test host Debian 13 with tmux 3.5a reached through a local port forward. Tabby was started with `TOMUX_DEV=1` and driven through its DevTools port. The restored tab's xterm.js buffer was read cell by cell. The first run used the unfixed build (`main` at 00c599d), the second the change's branch. `log.txt` showed `tomux plugin loaded` both times.

In window `@2` of session `tomux-e2e`, a script drew `status ESC[4mlast ESC[0m` on the bottom row, with nothing written after it, so tmux's capture of the pane ends with underline on. It then redrew row 3 every second as `ESC[33m redrawn NNNNN ESC[39m`, which sets only the colour. With the tab open, Tabby was quit and started again, and the restored tab was shown.

| Check | Unfixed build | Fixed build |
|---|---|---|
| Cells of the live-redrawn `redrawn NNNNN` line that are underlined | 12 of 12 (counter at 00030 and 00052) | 0 of 12 (counter at 00082 and 00090: it was still redrawing) |
| Colour of that line | yellow | yellow |
| `last` on the bottom row (underlined by the program) | underlined | underlined |
| Bash prompt in window `@7`, redrawn after the resize on restore (the script there had been stopped) | underlined (screenshot) | 0 of 12 cells underlined |

Not checked in this run: restoring a tab that runs Claude Code. The test host has no Claude Code, and the only Claude Code on the test machine runs in tmux sessions in daily use, which a tomux tab would resize.

Afterwards, 2026-11-26: the user tested the branch of PR #11 by hand in Tabby and reported that it worked. The report did not name the Tabby version or the programs in the restored tabs.

## Graphics query as a pane title (change ignore-kitty-graphics-pane-title, task 3.2), 2026-11-26

Before the fix, a throwaway local tmux 3.8 server showed the cause: after a program set the title `fix login bug` with OSC 2 and then wrote the Kitty graphics query `ESC _ Gi=31,s=1,v=1,a=q,t=d,f=24;AAAA ESC \`, `display-message -p '#{host}|#{pane_title}'` returned the query as the pane title.

Afterwards, 2026-11-26: the user tested the branch of PR #12 by hand in Tabby and reported that it worked. The report did not name the Tabby version, the tmux version, or whether the bug was first reproduced on the unfixed build.

## Empty `tmux -V` reply (change retry-empty-tmux-version, tasks 5.2 and 5.3), 2026-11-26

Tabby 1.0.238 on macOS. The test host runs Debian 13 with tmux 3.5a and is reached through a local port forward. Tabby was started with `TOMUX_DEV=1` and driven through its DevTools port. It restored 20 tomux tabs: 17 for two sessions of the test host, and 3 whose profile no longer exists.

| Check | Result |
|---|---|
| Normal startup, every tab shown once (task 5.2) | All 17 tabs bound to their windows. The log had one `tmux connection opened on SSH session #1 (tab ...)` per tmux session and `tmux connection shared, on SSH session #1 (tab ...)` for the other tabs. There were no warnings. |
| Seven startups | Every tab connected on the first `tmux -V`. The empty reply did not happen on its own. |
| One empty reply, simulated | A temporary wrapper on the host's `PATH` answered the first `tmux -V` with no output and passed everything else to tmux. The log had `warn: tmux -V gave no output, trying once more (no output; stderr: ""; EOF: yes; channel closed after 6 ms; SSH session destroyed: no) (SSH session #1, tab adopt @6)`, then `tmux connection opened` for that tab. The host saw one empty and one real `-V` call. All 17 tabs bound. |
| Both attempts empty, simulated (four empty replies) | Each of the two tmux sessions logged the retry warning and then `tmux connection failed on SSH session #n (tab adopt @n): TmuxVersionError: ... (tmux -V failed: no output; ...; SSH session destroyed: no (first attempt: no output; ...))`. The tab showed the same text. The other tabs of those sessions opened the connection again on a new SSH session and bound. Reconnect on the two failed tabs bound them to their windows. |

The wrapper and the `.bashrc` line that put it on `PATH` were removed afterwards.

Not tested: an empty reply that occurs on its own (task 5.3 stays open), and a reply lost because the SSH session was destroyed during the check.

## Tab order kept in tmux (change restore-tab-order, tasks 5.1–5.3), 2026-11-26

2026-11-26: the user tested the branch of PR #14 by hand in Tabby and reported that it worked. The report did not name the Tabby or tmux version, or which of the checks in tasks 5.1 and 5.2 were run (the `@tomux-order` values after a drag and after a hotkey move, a restart with tab restore off, a window created while Tabby was closed, and a restart with restore on).

Not checked: task 5.3, whether `set-option -w … @tomux-order` and `#{@tomux-order}` work on a tmux older than 3.6 (the only version checked, locally, while writing the change). So the README states no minimum tmux version for this feature.

## Alternate screen after a redraw (change restore-alternate-screen, task 4.3), 2026-11-26

Before the change, the user reproduced the bug by hand in Tabby: Claude Code started and exited normally came out clean, and so did Reconnect while it ran, but exiting it after a Tabby restart left its screen behind, with the shell's output printed over it from the top-left corner.

Setup: Tabby 1.0.238 on macOS, started with `TOMUX_DEV=1` and driven through its DevTools port, plugin linked to the change's branch (455 unit tests). The SSH host was the same Mac (`127.0.0.1:22`), with tmux 3.8 and a throwaway session `tomux-alt`; the usual Debian test host was not reachable. Each check read the tab's xterm.js state (active buffer, cursor, cursor visibility, mouse tracking mode, every buffer line) and compared the visible screen line by line with `tmux capture-pane -p` of the pane. Full-screen programs: Claude Code 2.1.332 (alternate screen, mouse tracking on, cursor shown), and a small script that enters the alternate screen, hides the cursor and turns on mouse modes 1002 and 1006, and turns all of that off again on exit. Programs were exited with `tmux send-keys`.

| Check | Result |
|---|---|
| Claude Code running, Tabby quit and started again | Tab restored on the alternate screen, screen as tmux's, cursor where tmux has it, mouse tracking `any`. Log: `Captured pane …, alternate screen` |
| Then Claude Code exited | Normal screen, identical to tmux's: the history (`old line 1`…`50`, each once) and the prompt on the row tmux restored. No Claude Code text anywhere in the buffer. Cursor shown, mouse off |
| Script running (cursor hidden, mouse 1002/1006), Tabby restarted | Alternate screen, cursor hidden, mouse `drag`, screen as tmux's |
| Then the script exited | Normal screen as tmux's, cursor shown, mouse off |
| Reconnect while the script ran, then the script exited | Alternate screen with cursor hidden and mouse `drag` after Reconnect; after the exit, normal screen as tmux's with no script text in the buffer |
| Connection dropped (tmux control client killed with SIGKILL, so no `%exit`), script exited, then Reconnect | Normal screen as tmux's, history once, no script text, cursor shown, mouse off |
| Same with SIGTERM | tmux sends `%exit`, which tomux treats as the session ending: the tab closes (existing behaviour, not part of this change) |
| Second pane in the window, active pane changed script → shell → script, then B→A→B in one tmux command | Each redraw on the right screen with the right cursor visibility and mouse mode; the quick switch ended on the shell pane. Screen as tmux's each time |
| Plain shell pane, Tabby restarted | Normal screen as tmux's, cursor shown, mouse off |
| Claude Code running, Tabby quit, its window made smaller (120x33 → 97x25), started again | tmux resized to 97x25 before the capture; screen as tmux's on the alternate screen; after Claude Code exited, normal screen as tmux's with no Claude Code text |

Found and fixed during this run: switching back to the script's pane drew its screen from the row of the shell's saved cursor instead of the top, because `ESC[?1049h` clears the alternate screen without moving the cursor. Claude Code's restore had looked right only because the shell's cursor was on the last row and Claude Code's screen fills every row. The redraw now moves the cursor home after the switch (unit test in `src/paneRedraw.spec.ts`), and the pane-switch checks above were run again on the fixed build.

Not checked: tmux older than 3.8 (the formats and `capture-pane -a` on tmux 2.1), the Debian test host, and mouse input reaching the program (only the tab's mouse mode was read, no clicks were sent).

## Profile colour on adopted tabs (change adopted-tab-profile-look, task 3.1), 2026-11-26

Setup: Tabby 1.0.238 on macOS, test host Debian 13 with tmux 3.5a reached through a local port forward. Tabby was started with `TOMUX_DEV=1` and driven through its DevTools port, with the plugin linked to the change's branch. `log.txt` showed `tomux plugin loaded`. Two tomux profiles were added for this run and removed afterwards: `tomux-color` (colour `#cc0000`, icon `fas fa-server`) and `tomux-nocolor` (neither), each on its own new session with two windows. Profiles were opened with `ProfilesService.openNewTabForProfile`, as the profile selector does. Every `AppService.openNewTab` call was recorded. The title a tab was opened with, below, is the `title` input of that call, not read from the tab header. Each check also read the tab header's colour bar, and the host's `tmux list-windows` and `tmux list-clients`.

| Check | Result |
|---|---|
| Open `tomux-color` on its session with windows `@20` and `@21`, no tab connected | The tab bound to `@20` and the extra tab for `@21` are both `#cc0000`, with the header bar drawn red, and both have the icon. The extra tab was opened with the title `tomux-color` and showed `tmux:1` once bound to its window. 2 windows, 1 client. |
| `tmux new-window` in that session from the host | One new tab for `@24`, red, with the icon, opened with the title `tomux-color`. Tabby selected it, and it then showed `tmux:2`. |
| The icon in the tab header | Not drawn with this Tabby's "show profile icon on tab" setting off. With the setting turned on in memory, all three headers drew the server icon. |
| Open `tomux-nocolor` on its session with windows `@22` and `@23` | Neither tab has a colour, an icon or a header bar. 2 windows, 1 client. |
| Set the `@21` tab to `#00aa00` as the tab menu's Color item does (`tab.color = value` on the tab, inside Angular's zone), quit Tabby with the Quit command and start it again | `@21` came back green, `@20` and `@24` red with the icon, and the `tomux-nocolor` tabs without a colour. All five windows were still on the host after the quit. |

The tab menu itself was not clicked: on macOS it is a native menu, which DevTools can't reach, so its action was run directly.

### Second run: unfixed build, several extra tabs, older saved tabs, 2026-11-26

Same setup and profiles. `tomux-color`'s session had four windows this time. The unfixed build was `main` at 882e63a, built from `git archive` into a temporary folder and linked in place of the branch.

| Check | Result |
|---|---|
| Unfixed build: open `tomux-color` on its session with windows `@25` to `@28`, no tab connected | The tab bound to `@25` is `#cc0000` with the icon. The three extra tabs for `@26`, `@27` and `@28` were opened with no title, colour or icon, and their headers have no colour bar. This is the reported bug. |
| Quit, link the fixed build, start Tabby again (tab restore on) | As saved: the `@25` tab red with the icon, the three extra tabs without a colour (the README's note on tabs an older tomux opened). Restored tabs that were not shown were not bound to their windows. |
| Fixed build, after closing those tabs: open `tomux-color` on a new session with windows `@31` to `@34` | All four tabs `#cc0000`, with the icon and a red header bar. The three extra tabs were opened with the title `tomux-color`. Only `@34` ended up selected, yet all three extra tabs were bound without a click and showed `tmux:1` to `tmux:3`: tabs tomux opens itself connect at once. Only restored tabs wait until they are first shown. 4 windows, 1 client. |
| `tmux new-window` in that session | One new tab for `@35`, red, with the icon, opened with the title `tomux-color`, then `tmux:4`. |
| Open `tomux-nocolor` on its session with windows `@29` and `@30` | Neither tab has a colour, an icon or a header bar. 2 windows, 1 client. |
| Set the `@32` tab to `#00aa00` as in the first run, quit with the Quit command and start again | `@32` came back green, `@31` and `@33` to `@35` red with the icon, and the `tomux-nocolor` tabs without a colour. All seven windows were still on the host after the quit. |

## Branch claude-exit after merging main, 2026-11-26

Setup: Tabby 1.0.238 on macOS, started with `TOMUX_DEV=1` and driven through its DevTools port, plugin linked to the branch at c56030a (`main` merged into the restore-alternate-screen change, 476 unit tests). `log.txt` showed `tomux plugin loaded`. The Debian test host was not reachable, so the SSH host was the same Mac (`127.0.0.1:22`) with tmux 3.8 and a throwaway session `tomux-merge`, opened by a tomux profile added for this run and removed afterwards. Screens were compared as in the alternate-screen run: the tab's xterm.js state (active buffer, cursor, cursor visibility, mouse tracking mode, every line) against `tmux capture-pane` and `display-message` of the pane, and where noted the whole scrollback against `capture-pane -S -`. Full-screen programs: Claude Code 2.1.332 and the same small script (alternate screen, hidden cursor, mouse modes 1002 and 1006), both exited with `tmux send-keys`.

General checks:

| Check | Result |
|---|---|
| Open the profile on a session that does not exist | Session created with one window, bound to the one tab. 1 control client |
| Typing | `echo "a b  c é \$HOME-x"` arrived as typed. Screen and cursor identical to tmux's |
| `tmux new-window` from outside, then the real `+` button | One tab each. `+` created one window and selected it |
| Renames | tmux → tab title. Tab → tmux through `setCustomTitle`, and the custom title was cleared afterwards |
| Tabby window resized (120x33 → 97x25) | Every window followed. tmux's current window followed the selected tab |
| User close of a tab | Only that window killed |
| Quit and start again, every tab shown before the quit | Tabs back in order, each showing its window's history once (whole scrollback identical to tmux's). 1 client |
| Window killed and window created while Tabby was closed | The killed one did not come back. The new one opened as an extra tab |
| Control client killed with SIGKILL | Each tab printed "Lost the connection to tmux" and "Press any key to reconnect". A key press reconnected that tab without sending the key to the shell. Each tab reconnects on its own |
| Profile given a colour and an icon, then `tmux new-window` | The new adopted tab had the colour and the icon |

Alternate screen (the scenarios of task 4.3, run again on the merged build):

| Check | Result |
|---|---|
| Claude Code running, Tabby quit and started again | Alternate screen, cursor shown, mouse `any`, screen as tmux's |
| Then Claude Code exited | Normal screen, whole scrollback identical to tmux's, cursor shown, mouse off |
| Script running, Tabby restarted, then the script exited | Alternate screen with cursor hidden and mouse `drag`, then normal screen as tmux's with no script text |
| Plain shell tab after the restart | Normal screen and whole scrollback as tmux's, history once |
| Reconnect while the script ran, then the script exited | Alternate screen with cursor hidden and mouse `drag` after Reconnect. Normal screen as tmux's after the exit |
| Control client killed with SIGKILL, script exited, then a key press to reconnect | Normal screen as tmux's, no script text, cursor shown, mouse off. Wheel events scrolled Tabby's scrollback (viewport row 19 → 0) and tmux did not enter copy mode |
| Second pane, active pane script → shell → script, then B→A→B in one tmux command | Each redraw on the right screen from the top row, with the right cursor visibility and mouse mode. The pane's rows were identical to tmux's, and the tab rows below the smaller pane were empty. The quick switch ended on the shell pane |
| Claude Code running, Tabby quit, tmux window set to 120x33 by another control client, Tabby started at 92x25 | tmux sized to 92x25 before the capture, alternate screen as tmux's. After Claude Code exited, normal screen and whole scrollback as tmux's, with no Claude Code text |

Bug found, already in the code before this branch (`getRecoveryToken` in `src/components/tomuxTab.component.ts` is unchanged since the first commit): a restored tab that is never shown before Tabby quits again loses its window. Its recovery token is saved without `windowId` (the tab's `windowId` is still null, so the window in its adopt intent is not used). On the next start the restored tab gets a `new` intent, its window opens again as an extra tab, and showing the restored tab creates a new tmux window. Seen with two windows, and confirmed in Tabby's saved `tabsRecovery`.

Setup mistake, not a tomux problem: a first try at the different-size restore set the size with `tmux resize-window`, which sets the window's `window-size` to `manual`, so tmux ignored the client size tomux asked for.

Not checked: tmux older than 3.8, the Debian test host, mouse clicks reaching a program, the empty `tmux -V` retry (the version was read on the first try).

## Restored tab keeps its window until shown (change keep-unshown-tab-window, task 2.2), 2026-11-26

The user ran the change's scenarios in a running Tabby against a real tmux and reported them successful: restart twice without showing a restored tab, kill that tab's window while Tabby is closed, and close an unshown restored tab then reopen it. The details of that run (versions, host, window ids) were not recorded.

A second run, recorded here: Tabby 1.0.238 on macOS, started with `TOMUX_DEV=1` and driven through its DevTools port, plugin linked to the change's branch (481 unit tests). `log.txt` showed `tomux plugin loaded`. The SSH host was the same Mac (`127.0.0.1:22`) with tmux 3.8 and a throwaway session `tomux-unshown`, opened by a tomux profile added for this run and removed afterwards. The profile opened window `@146`, and `tmux new-window` from outside added `@147` (`second`), `@148` (`killme`) and `@149` (`closeme`). With the Welcome tab selected, Tabby was quit with `HostAppService.quit()`. Tabby selects the last restored tab, so `closeme` was shown at each start and the other tabs were not. User close was `AppService.closeTab(tab, true)` and reopen was `AppService.reopenLastTab()`, the calls Tabby's own close and reopen make. Saved tokens were read from Tabby's `tabsRecovery`, and each result was checked on the host with `tmux list-windows` and `tmux list-clients`.

| Check | Result |
|---|---|
| Before the first quit | Four tabs bound to `@146` to `@149`. `tabsRecovery` had each window id |
| First restart | Tabs back in order. Only `closeme` bound, the other three unbound with `adopt` intents. `tabsRecovery`, saved again by the new build, still had `@146`, `@147` and `@148` for the unbound tabs. 1 control client, same four windows |
| Close the unshown `@146` tab, then reopen the last closed tab | The reopen-stack token had `windowId: @146` and `userClosed`. `@146` was not killed by the close. The reopened tab bound `@146`, at the end of the tab bar. No new window |
| `tabsRecovery` before the second quit | `@147`, `@148`, `@149`, `@146`: `@147` and `@148` were never shown and still had their windows |
| `@148` killed on the host while Tabby was closed, then the second restart | The `killme` tab closed itself (`log.txt`: "tmux window @148 no longer exists"). No new window |
| After the second restart, `second` (never shown since the first quit) selected | Tabs `second`, `closeme`, `@146` in order, no extra tab. `second` bound `@147` and showed its shell. Windows `@146`, `@147`, `@149` only, 1 control client |

Not checked in this run: tokens saved by a build without this change (the note below is from the code, not from a run), the Debian test host, tmux older than 3.8.

Tabs saved by a build without this change have no window id in their token. They come back as new-window tabs once. To avoid that, show or close each restored tab once before quitting Tabby with the new build.

## Tab order in a second Tabby window (change record-order-other-windows, task 4.2), 2026-11-27

Setup: Tabby 1.0.238 on macOS, started with `TOMUX_DEV=1` and driven through its DevTools port, plugin linked to the change's branch (479 unit tests). `log.txt` showed `tomux plugin loaded`. The SSH host was the same Mac (`127.0.0.1:22`), with tmux 3.8 and a throwaway session `tomux-order` with windows `@152` (`one`, number 0), `@153` (`two`, 1) and `@154` (`three`, 2) and no `@tomux-order`. A tomux profile and an SSH profile for it were added for this run and removed afterwards. Second Tabby windows were opened with `HostAppService.newWindow()`, and reported `isMainWindow: false`. The profile was opened with `ProfilesService.openNewTabForProfile`, as the profile selector does. Tabs were moved with real mouse drags on the tab headers (DevTools mouse events). The main Tabby window also held restored tabs of another session that never connected. Every value was read on the host with `tmux list-windows -F '#{window_id} #{window_index} #{window_name} #{@tomux-order}'`.

| Check | Result |
|---|---|
| Open the profile in a second Tabby window, main window has no tab for the session | Tabs `one`, `two`, `three`. `@tomux-order` became `0`, `1`, `2` right after adoption (before this change, a second window wrote nothing). |
| Drag `three` to the far left in the second window | Within 1 s: `three`=0, `one`=1, `two`=2. Window numbers unchanged. |
| Close the second Tabby window | All three windows kept, values unchanged, 0 clients. Nothing killed (no "Killing tmux window" line in `log.txt`). |
| Open a new second Tabby window and open the profile there | Tabs came back as `three`, `one`, `two`, the dragged order. Values unchanged. |
| Open the profile in the main window too | Tabs `three`, `one`, `two` there as well. 2 clients. |
| Drag `two` to the far left in the second window, then wait 16 s | `two`=0, `three`=1, `one`=2 at 2 s and still at 16 s: the main window, whose tabs did not change, did not write over it. |
| Then drag `one` in front of `three` in the main window (its last-written values were `three`=0, `one`=1, `two`=2) | `one`=0, `three`=1, `two`=2 at 2 s and at 16 s: the main window's whole order, no tie. Writing only the differences would have left `two` at the second window's 0, tied with `one`. |
| Drag `one` to the far left in the second window (`one`=0, `two`=1, `three`=2), quit Tabby, start it again (tab restore on), show the restored `tomux-order` tab | The main window restored `one`, `three`, `two` and recorded that: `one`=0, `three`=1, `two`=2, replacing the second window's order, as the README and the spec scenario "Tabby restarts after a reorder in a second Tabby window" say. All three windows survived the quit. |

Not checked: Tabby's move-tab hotkeys in a second window, a tmux window created or closed while two Tabby windows show the session (design D2, Risks), the Debian test host, and tmux older than 3.8.

## Redraw of a pane shorter than the tab (code-review fixes to restore-alternate-screen), 2026-11-27

Setup: Tabby 1.0.238 on macOS, started with `TOMUX_DEV=1` and driven through its DevTools port, plugin linked to a build with the fixes (484 unit tests). `log.txt` showed `tomux plugin loaded`. The SSH host was the same Mac (`127.0.0.1:22`) with tmux 3.8 and a throwaway session `tomux-redraw`, opened by a tomux profile added for this run and removed afterwards. The window was split in two, so the active pane had 11 rows in a 25-row tab, and `seq 1 300` gave it about 290 lines of history. The full-screen program was a small script (alternate screen, hidden cursor, mouse modes 1002 and 1006, any key exits and turns them off), run and exited with `tmux send-keys`. Each check compared the tab's xterm.js state (active buffer, every visible row, cursor, cursor visibility, mouse tracking mode) with `tmux capture-pane` and `display-message` of the active pane.

| Check | Result |
|---|---|
| Profile opened on the split window | The pane's 11 rows on tab rows 0 to 10, identical to tmux's, and the rows below empty. Cursor as tmux's |
| Program running in the short pane, Tabby quit and started again | Alternate screen, rows and cursor as tmux's, cursor hidden, mouse `drag` |
| Then the program exited | Normal screen, cursor shown, mouse off. The saved cursor put the exit text on the pane's last row, as tmux did (the old code put it 13 rows higher, on a history line). Then the tab and the pane differ by one row: see the bug below |
| Program running, the next capture made to fail (DevTools replaced `captureWithCursor` once with a rejected promise), active pane switched | The tab cleared, on the normal screen with the cursor shown and the mouse off. `log.txt`: "Could not capture the pane" |
| Active pane switched back to the program | Alternate screen, rows and cursor as tmux's, cursor hidden, mouse `drag` |

Bug found, already there before these fixes: when a pane shorter than the tab prints a newline on its last row, tmux scrolls the pane, but the tab moves its cursor to the row below the pane, so the tab and the pane drift apart by a row each time. Seen after the program's exit (one row) and after `echo live-one` (two more rows). The tab is right again after its next redraw.

The same comparison against a real tmux, with `renderCapture` run in `@xterm/headless` instead of Tabby, showed the bug the fixes address before they were made: on the old code the pane's screen ended on tab rows 13 to 24 and the cursor was placed counting from row 0.

## SSH toolbar Ports and Reconnect (change add-ssh-toolbar, task 4.2), 2026-11-27

Setup as in the run above (same build, same Tabby, same host). An SSH profile for `127.0.0.1:22` with one forwarded port in its settings (local 18081 → 127.0.0.1:22) and a tomux profile on a throwaway session `tomux-toolbar` were added for this run and removed afterwards. Toolbar buttons were clicked in the page (`click()` inside Angular's zone). The Ports dialog was filled through its own fields and its "Forward port" button. Forwards were reached with a socket from the Mac, and nothing else listened on their ports. A tomux tab reads "On session end" and "Clear service messages on connect" from its SSH profile, so they were changed there, in Tabby's config, before opening a new tab.

| Check | Result |
|---|---|
| Toolbar, connected | Green dot, `user@127.0.0.1:22` and `tomux-toolbar`, then Reconnect, SFTP, Ports and Unpin |
| Profile forward | Listed in the Ports dialog ("profile forward"). Port 18081 answered with the host's SSH banner |
| Local forward 18080 → 127.0.0.1:22 added in the dialog | Listed, and port 18080 answered with the host's SSH banner |
| Ports in a second tab of the session (a window added with `tmux new-window`) | Its own dialog listed both forwards. Both tabs use the same SSH session |
| Reconnect while connected | Same window, history shown once (each of 40 marked lines once), screen and cursor as tmux's. The other tab received all 15 lines a loop printed during the reconnect. Same tmux client (same pid), no windows added or removed |
| "Clear service messages on connect" off, Reconnect | Each of 60 marked lines once, screen as tmux's |
| Double-click on Reconnect (two clicks in one go) | One tmux client attached, history once |
| Then every tab of the session closed (`AppService.closeTab` without the user flag, so the windows were kept) | The tmux client detached within the 3 s idle delay. The three windows were still there |
| Control client killed with SIGKILL, pinned toolbar | Red dot and only Reconnect and Unpin, with no input after the kill. The tab printed "Lost the connection to tmux" |
| Reconnect after the drop | Logged in again on a new tmux client and showed the same window, history once, screen as tmux's. No windows added |
| Window killed on the host while disconnected, then Reconnect in its tab | The tab closed ("no longer exists"), no window created |
| `bash` then `exit` typed in the tab (through xterm.js input, so Tabby counts it as an explicit exit), then Reconnect | The tab stayed and showed its window again |
| SSH profile set to close on session end, new tab, Reconnect | The tab stayed, bound to its window |

Not checked in this run: Windows, and Tabby's "Press any key to reconnect" path (Reconnect was always the toolbar button).

## A shorter pane scrolls within its rows (change short-pane-scroll, task 4.2), 2026-11-27

Setup: Tabby 1.0.238 on macOS, started with `TOMUX_DEV=1` and driven through its DevTools port, plugin linked to the change's branch (550 unit tests). `log.txt` showed `tomux plugin loaded`. The SSH host was the same Mac (`127.0.0.1:22`) with tmux 3.8 and a throwaway session `tomux-short` (bash with prompt `$ `, about 300 lines of history), opened by a tomux profile added for this run and removed afterwards. The host key was accepted once per connection, after checking its fingerprint against the Mac's. Output came from `tmux send-keys` into the active pane. Layout changes came from tmux commands (`split-window -d`, `kill-pane`, `resize-pane`, `resize-pane -Z`, `select-pane`) and from resizing Tabby's window with Electron's `setSize`. Each check compared the tab's xterm.js state (active buffer, every row, cursor, last scrollback lines) with `tmux capture-pane` and `display-message` of the active pane. Redraws were counted from the "Captured pane" lines in `log.txt`.

| Check | Result |
|---|---|
| Profile opened on a split window (pane 8 rows of 25) | Rows and cursor as tmux's, rows below the pane empty |
| `echo one`, `echo two`, then `seq 1 40` on the pane's last row | Same, and the tab's scrollback ends as tmux's history. The drift recorded in "Redraw of a pane shorter than the tab" is gone |
| A program sets rows 2 to 5 as its region, scrolls in it, resets it, then 5 lines | Rows and cursor as tmux's. The scrollback differs: tmux 3.8 puts lines scrolled out of a region below the top row into its history, xterm.js drops them. The same happens on a one-pane tmux window, so it is not about short panes |
| A program on the alternate screen printing 20 lines, then its exit; `less` paged to its end, then quit | Alternate screen while running, normal screen after, rows and cursor as tmux's each time |
| Tabby window taller (pane 8 → 15 rows of 38), then shorter (5 rows of 19), each followed by output | As tmux's. One redraw per resize |
| Other pane closed (pane 25 rows of 25), then `seq 1 40` | As tmux's, scrolling at the tab's last row |
| `split-window -d` (pane 25 → 12 rows, no pane switch), then output | As tmux's |
| Zoom, `seq 1 40`, unzoom, `echo after-unzoom` | As tmux's at each step |
| `resize-pane -y 6`, then output | As tmux's |
| Active pane switched from a 7-row pane to a 17-row pane and back, output after each | As tmux's |
| `pane-border-status top` on the window, tab opened after it was set: lone pane (31 rows in a 32-row window), `split-window -d` (top pane 15 rows), Tabby window shorter (11 rows of 25), output after each | As tmux's. No redraw for output, one per height change |
| `pane-border-status top` set while the tab was open | The tab kept its earlier value: one row off from tmux until the tab was opened again, as the design says |
| Next capture made to fail (DevTools replaced `captureWithCursor` once), then the active pane switched | The tab cleared (`log.txt`: "Could not capture the pane"). The next layout change (`resize-pane -y 9`) drew the new pane, and output then matched tmux's |
| One-pane window without the status line, Tabby window resized twice, output after each | As tmux's, with no redraw |

Not checked in this run: Windows, the Debian test host, tmux older than 3.8, dragging Tabby's window (several layout changes in a row), and a lone pane with `pane-border-status bottom`.

## Branch integration (PRs #16, #18, #19 and #20 merged onto `main`), 2026-11-27

Setup: Tabby 1.0.238 on macOS, started with `TOMUX_DEV=1` and driven through its DevTools port, plugin linked to the `integration` branch (553 unit tests). `log.txt` showed `tomux plugin loaded` at every start and no `warn` or `error` lines during the run. The SSH host was the same Mac (`127.0.0.1:22`) with tmux 3.8 and two throwaway sessions, `int-a` and `int-b`, each opened by a tomux profile added for this run and removed afterwards (`int-a` with colour `#cc0000` and icon `fas fa-server`, and set as the default profile). Screens were compared as in the earlier runs: the tab's xterm.js state (active buffer, rows, cursor, cursor visibility, mouse tracking mode, and where noted the whole buffer) against `tmux capture-pane` and `display-message` of the active pane. The full-screen program was the small script used before (alternate screen, hidden cursor, mouse modes 1002 and 1006, any key exits and undoes them). Tabby was quit with Electron's `app.quit()`, user close was `AppService.closeTab(tab, true)`, reopen was `AppService.reopenLastTab()`, and tab moves were `moveSelectedTabLeft` (the move-tab hotkey's call) or real mouse drags on the tab headers (DevTools mouse events).

Behaviour already in `main`:

| Check | Result |
|---|---|
| Open the profile on a session that does not exist | One window, bound to the one tab, with the profile's colour and icon. 1 control client |
| Typing | `echo "a b  c é \$HOME-x"` arrived as typed. Screen and cursor as tmux's |
| `tmux new-window` from outside, then the real `+` button | One tab each, both with the profile's colour and icon. `+` created one window |
| Renames | tmux → tab title. Tab → tmux through the outer tab's `setCustomTitle`, and the custom title was cleared afterwards |
| Tabby window resized (97x25 → 132x37) | Every window followed. tmux's current window followed the selected tab |
| User close, then reopen | Only that window killed (logged). Reopen created a new window |
| Quit and start again | Tabs back in order (including a move made before the quit), history once (whole buffer identical to tmux's). The window killed while Tabby was closed closed its tab ("no longer exists"), and the window created meanwhile opened as an extra tab. 1 client |
| Control client killed with SIGKILL | "Lost the connection to tmux" and "Press any key to reconnect". The toolbar showed only Reconnect and Unpin. A key press reconnected the tab without typing the key. Whole buffer as tmux's |
| Toolbar Reconnect while connected, then a double-click on it | Same tmux client, 1 client after the double-click, history once |
| SFTP and Ports from the toolbar, after `cd /var/log` | The panel opened in `/private/var/log`. The Ports dialog opened |
| Program titles (prompt title turned off) | `fix login bug` shown, then ignored once the window was named `api2`, shown again after renaming back to `tmux:5`, and `tmux:5` after an empty title |
| Kitty graphics query after a title | tmux's pane title became the query, the tab kept `fix login bug` |
| 30 MB of `yes` output | The tab matched tmux's screen when it ended, and another tab answered at once |
| Underline left on by a restored screen (`ul` script on the bottom row, row 3 redrawn in yellow every second), restart | 0 of 12 cells of the redrawn line underlined, all yellow. The program's own underline on the bottom row kept |

The fixes merged into `integration`:

| Check | Result |
|---|---|
| #16: program on the alternate screen, restart | Alternate screen, cursor hidden, mouse `drag`, screen as tmux's. After it exited, normal screen with the whole buffer as tmux's and no program text |
| #16: Reconnect while the program ran, then its exit | Alternate screen after Reconnect. After the exit, whole buffer as tmux's, no program text |
| #16 and #19: split window, program in the 12-row pane: switch to the shell pane and back, then B→A→B in one tmux command | Each redraw from the tab's top row with the right buffer, cursor and mouse mode, rows below the pane empty. The quick switch ended on the shell pane |
| #19: restart with three tabs not shown | Their tokens (`includeState`) and `tabsRecovery` kept `@166`, `@167` and `@169` |
| #19: second restart with `unshown` still not shown | Its tab was still reserved for `@169`. No extra tab, no new window |
| #19: user close of the unshown tab, then reopen | `@169` not killed. The reopened tab bound `@169` at the end of the tab bar |
| #20: program in a 14-row pane, restart, exit, `seq` | Rows and cursor as tmux's, rows below empty, no drift |
| #20: output after each of: Tabby window taller and shorter, zoom and unzoom, `resize-pane -y 6`, switch to the other pane and back, other pane closed, `split-window -d` | Rows and cursor as tmux's after every step |
| #18: open `int-b` in a second Tabby window | `@tomux-order` written as `0`, `1`, `2` at once |
| #18: move-tab hotkey, then a mouse drag, in the second window | Each new order written within 1.5 s |
| #18: `int-b` also open in the main window, drag in the second window, wait 16 s | The main window did not write over it |
| #18: drag in the main window | The main window's whole order written, still there 16 s later |
| #18: close the second window | Nothing killed. 1 client left |
| #18: new second window, drag there, quit, start, show the restored `int-b` tab | The main window restored its own order (`three`, `two`, `one`) and wrote it |

Not checked in this run: Windows and Linux, the Debian test host, tmux older than 3.8, Claude Code itself (the script stood in for it), password login, Home and End keys, SFTP upload and download, forwarded ports set in the SSH profile, a failed capture, `pane-border-status`, Tabby's Switch profile, and laptop sleep.

## trzsz `tsz` in a tomux tab (line feed sent as C-j), 2026-11-27

Setup: Windows Tabby with the tabby-trzsz plugin, a tomux tab on the `integration` build with the `sendKeys.ts` fix. The remote host runs tsz 1.1.7.

| Check | Result |
|---|---|
| `tsz <file>` in a plain SSH tab, and in a plain SSH tab running tmux | Saved to the download folder, before and after the fix |
| `tsz <file>` in a tomux tab, before the fix | Hung after `::TRZSZ:TRANSFER:S:1.1.7:…`. trzsz's reply line ends in `\n`, which went out as `send-keys Enter` and reached tsz (raw mode) as `\r` |
| `tsz <file>` in a tomux tab, after the fix | Works (reported by the user) |
| Local probe: tmux 3.4 control mode, npm `tsz` in the pane, trzsz-js client, tomux's `encodeSendKeys` and `PaneOutputNormalizer` | Hung before the fix. After it, the file arrived byte for byte |
| tmux 3.4: `send-keys C-j` and `send-keys 0x0a` with `extended-keys` off, on and always, the program asking for modifyOtherKeys | Both reached the program as `\n` in every mode |

Not checked: `trz` (upload), tmux 3.5 or later with extended keys, and pasting LF-only text on Windows into nano or fzf (it now arrives as `\n`, as in a plain SSH tab).

## Failed connect offers a reconnect; empty `tmux -V` reply does not block (change recover-failed-connect, task 4.5), 2026-11-30

Setup: Windows Tabby with the `recover-failed-connect` build installed from the tarball (the installed `dist/index.js` is identical to the build), a tomux tab on the Mac (tmux 3.8).

| Check | Result |
|---|---|
| Tabby restarted with the new build | `tomux plugin loaded`. SSH login, then `tmux connection opened on SSH session #1 (tab new)`; the tab bound `@215` and sized it to 228x58. No warning or error from tomux. The two `error: [object Object]` lines after `Checking for updates` are Tabby's and appear in earlier runs too |

Not checked: a failed connect followed by "Press any key to reconnect" and a key press (task 4.2), and an empty `tmux -V` reply in a running Tabby (task 4.3). Both need a temporary `tmux` wrapper on the host and were dropped; the unit tests in `src/connectFailure.spec.ts` and `src/tmux/connection.spec.ts` cover them. An invalid session name without a reconnect offer (task 4.4) is not yet checked.

### macOS, 2026-11-30

Setup: Tabby 1.0.238 on macOS, started with `TOMUX_DEV=1` and driven through its DevTools port, plugin linked to the `integration` branch at 787a5b5 (566 unit tests). `log.txt` showed `tomux plugin loaded`. The SSH host was the same Mac with tmux 3.8, reached through a second, throwaway `sshd` started as the user on `127.0.0.1:2246`. That `sshd` ran every command through a `ForceCommand` script whose mode file decided what `tmux -V` and `tmux -CC` did: pass through, answer `tmux -V` empty once, or answer `tmux -V` empty and make `tmux -CC` print `zsh:1: command not found: tmux` and exit 127. The real `sshd`, the user's `PATH` and the `tmux` on the host were not changed. An SSH profile for that `sshd` and two tomux profiles (`rfc-test` and `bad.name`) were added for this run and removed afterwards. Key presses were real key events sent to the focused terminal (DevTools `Input.dispatchKeyEvent`). Each result was read from the tab's xterm.js buffer and the tab's `reconnectOffered`, and checked on the host with `tmux list-windows` / `tmux list-clients`.

| Check | Result |
|---|---|
| Tab opened with tmux working | Connected and bound `@217`. One tmux client in control mode |
| Mode set to broken, the SSH connection dropped (session `sshd` killed) | "Lost the connection to tmux…", then "Press any key to reconnect" (Tabby's own offer) |
| Key press, still broken (task 4.2) | `log.txt`: `tmux -V gave no output, continuing without the tmux version (no output; stderr: ""; EOF: yes; …; SSH session destroyed: no)`, then `tmux connection failed …: Error: tmux control mode did not start (lost); the host printed: "zsh:1: command not found: tmux"`. The tab showed the same error and "Press any key to reconnect" again |
| Second key press, still broken | The same error and the offer a third time. The `ForceCommand` log shows one `tmux -V` and one `tmux -CC` per press |
| Mode set back to pass through, key press | Reconnected to `@217` (`tab adopt @217`). No other window in the session, one control client |
| Connection dropped, `tmux -V` answers empty once, key press (task 4.3) | One warning `tmux -V gave no output, continuing without the tmux version …`, then `tmux connection opened` on the first try, back on `@217` |
| All tabs closed, new tab opened, `tmux -V` answers empty once (task 4.3) | Same warning, then `tmux connection opened on SSH session #6 (tab new)`, bound `@220` |
| Throwaway `sshd` stopped, key press three times | Each press: "Could not connect: Error: Connection refused (os error 61)" and "Press any key to reconnect". Counted in the whole buffer after each press: 1, 2, 3 errors and 2, 3, 4 offers |
| `sshd` started again, key press | Reconnected to `@220` |
| tomux profile with session name `bad.name` (task 4.4) | `tmux does not allow "." in session names.` and no "Press any key to reconnect" (`reconnectOffered` false). Two key presses changed nothing, and no command reached the host |

Not checked: a failure in the attach stage (no window bound) in a running Tabby, and an empty `tmux -V` with the SSH session destroyed. The unit tests cover both.

## Demo GIF recording (`scripts/demo`), 2026-11-30

Setup: Tabby 1.0.238 on macOS, started by `scripts/demo/record.mjs` with `TOMUX_DEV=1`, a separate data folder (`--user-data-dir` and `TABBY_CONFIG_DIRECTORY`) and the plugin built from branch `demo-gif`. `log.txt` in that folder showed `tomux plugin loaded` at both starts. The host was the demo container from `scripts/demo/host.sh`: Debian 13 with tmux 3.5a, reached at `127.0.0.1:2222`. The real Tabby config was not used: its modification time was the same before and after the first launch.

Two full takes ran without errors. In each:
- At start, Tabby opened the default tomux profile, which created session `demo` with one tab, and the host showed one client.
- `tmux new-window -n top htop` typed in that tab opened a `top` tab running htop.
- `tmux rename-window build` renamed the first tab to `build`.
- A real click on `+` opened a third tab, and `tmux list-windows` in it listed `0: build`, `1: top`, `2: tmux:2`.
- A clock loop (`while sleep 1; do date +%T; done`) was started, Tabby was quit with `HostAppService.quit()` and started again 4 s later. The three tabs came back in the same order. The clock tab showed lines from the seconds while Tabby was closed, htop was live, and `build` showed its history. The host had `0:build, 1:top, 2:tmux:2` at the end.

Tab names were read from the tab headers. The other results were read from the recorded frames.

## Demo GIF for remote-terminal users (`scripts/demo/record.mjs`), 2026-12-01

Setup: Tabby 1.0.238 on macOS, started by `scripts/demo/record.mjs` with `TOMUX_DEV=1` and a separate data folder, plugin built from branch `demo-gif` (566 unit tests). `log.txt` in that folder showed `tomux plugin loaded` at both starts and no `warn` or `error` lines. The host was the demo container from `scripts/demo/host.sh`: Debian 13 with tmux 3.5a, host name `my-server`, reached at `127.0.0.1:2222`. Clicks, wheel scrolls and drags were DevTools mouse events. ⌘R, ⌘C and Enter were real key events (`Input.dispatchKeyEvent`).

The take that made `doc/demo.gif`, and several takes before it:
- Tabby started with only the local `laptop` tab. The tab bar's profile button opened the selector, which listed `laptop`, `my-server` (`tmux session "work"`) and `my-server (SSH login)`. Clicking `my-server` opened a tab on the host showing `demo@my-server:~$`, and the host showed one client on session `work`.
- After `my-server` was made the default profile (through `ConfigService`, not on screen), two clicks on `+` each opened one more tab on the same session. The tabs ran `./build.sh`, `htop` and `tail -f app/logs/app.log`.
- ⌘R on the first server tab opened Tabby's Rename tab dialog. Typing `build` and Enter renamed the tab, and the tmux window became `build`.
- Six wheel notches up over that tab scrolled Tabby's scrollback to the top of the build output; tmux did not enter copy mode. A drag selected one line, and ⌘C showed Tabby's "Copied" toast and cleared the selection.
- Tabby was quit with `HostAppService.quit()` and started again about 4 s later. The four tabs came back in order. The build had gone from step 64 at the quit to step 79 when read again after the restart, and its tab showed the steps printed while Tabby was closed. htop and the log tail were live. The host had `0:build, 1:tmux:1, 2:tmux:2` at the end.

`make-gif.mjs --slow 1.33` turned that take into a 38.9 s GIF (29.2 s at recorded speed), 133 frames, 1.73 MB.

An earlier take found that Tabby keeps inactive tabs laid out off-screen (`x` about -9585), so the script picks the terminal whose box is on screen. The build steps were read from `tmux capture-pane` on the host, tab names from the tab headers, and the rest from the recorded frames.

`scripts/demo/record-tmux.mjs` (the old demo, now `doc/demo-tmux.gif`) was also run once after the helpers moved to `lib.mjs`. It finished without errors and the host had `0:build, 1:top, 2:tmux:2` at the end. `doc/demo-tmux.gif` was not re-recorded.

## README tips (folder title, Claude Code, locale), 2026-12-01

Setup: Tabby 1.0.238 on macOS, started with `TOMUX_DEV=1`, a separate data folder (`scripts/demo/setup.mjs`) and the plugin built from branch `demo-gif` at 4503fc3 (566 unit tests). `log.txt` in that folder showed `tomux plugin loaded`. The host was the demo container from `scripts/demo/host.sh`: Debian 13 with tmux 3.5a, no default locale. Tabby was driven through its DevTools port. Key presses were real key events (`Input.dispatchKeyEvent`). Results were read from the tab headers, the tab's xterm.js buffer, screenshots of the tab bar, and `tmux display` on the host. The Claude Code checks ran Claude Code 2.1.333 in a throwaway local tmux 3.5a server with a clean environment (`env -i`), reading `#{pane_title}`. They check Claude Code's behaviour inside tmux, not tomux.

| Check | Result |
|---|---|
| Session's locale | `LANG` and `LC_ALL` empty: Tabby sent none. The control client had `client_utf8` 0 |
| `printf 'café ✓'`, pane title `título ✓` (OSC 2), window renamed `café`; then Tabby restarted (redraw from tmux) | All shown correctly in the tab and tab titles, before and after the restart. No `_` |
| Shell in the C locale | Typed `ação` echoed as `a\303\247\303\243o`; `ls` listed `'caf'$'\303\251''.txt'` |
| `LANG=C.UTF-8` set in `~/.bashrc` when no locale is set, new window | `ação` and `café.txt` shown as typed |
| Prompt sets OSC 2 to the folder (`tmux*\|screen*` case) | Unnamed tab showed `~`, then `~/projects/some-long-client-name/backend/services/billing`, cut as `~/projects/some-long-…`. The named tab kept `café` |
| Title wrapped in U+200F U+200E … U+200E, Custom CSS `tab-header .name { unicode-bidi: plaintext; text-align: left; }` | Tab showed `…ckend/services/billing`. A long OSC 2 title without the marks was still cut at the end (`Fix the login bug in the…`) |
| `printf '\a'` in a background tomux tab, Terminal bell at its default | Default is Off. The tab's frontend `bell$` fired; nothing else happened |
| Same, Terminal bell set to Audible | Tabby's bell player played once for the background tab |
| Shift+Enter, Ctrl+Enter, Enter in a raw-mode reader that asks for modifyOtherKeys 2 and kitty flags 1, default tmux config | `\r \r \r` |
| Same with `extended-keys on`, `extended-keys-format csi-u`, `terminal-features 'xterm*:extkeys'` | `\r \r \r` |
| Same in a plain SSH tab (no tmux) | `\r \r \r`. Shift+Up gave `ESC [1;2A`, so the Shift modifier was applied: Tabby sends Shift+Enter as Enter |
| Ctrl+J in a tomux tab with the extended-keys config and the reader asking for extended keys | `ESC [106;5u` |
| Claude Code inside tmux, `TMUX` set, task running | Pane title `✳ Sleep 12 seconds command` throughout |
| Same with `env -u TMUX -u TMUX_PANE claude` | `◐`/`◑ Sleep 12 seconds command` while working, `✳ …` when done |
| Claude Code, Ctrl+J (`send-keys 0x0a`, and `C-j` with extended keys on) | A new line in the prompt |
| Claude Code, `send-keys S-Enter` with `extended-keys on` | A new line. With extended keys off it submitted the prompt |

Not checked: Claude Code's own `terminal_bell` notification end to end (the bell was rung with `printf '\a'`), tmux older than 3.5a, and zsh or fish.

## Production build (change add-npm-release-pipeline, task 1.5), 2026-12-01

Setup: Tabby 1.0.238 on macOS, started with `TOMUX_DEV=1` and driven through its DevTools port, with a separate data folder (`--user-data-dir` and `TABBY_CONFIG_DIRECTORY`) holding only a test profile and this branch linked in as the plugin. `dist/index.js` came from `npm run build` (production mode, no source map). The SSH host was the demo host from `scripts/demo/host.sh` (Debian, tmux 3.5a) with a throwaway session `relcheck`. The tomux profile was the default, so Tabby connected at start. Each result was checked on the host with `tmux list-windows`, `list-clients` and `capture-pane`.

| Check | Result |
|---|---|
| `log.txt` | `tomux plugin loaded v0.1.0` at both starts, no `warn` or `error` lines |
| `window.__tomuxDev` | Present, with `injector`, `tomux` and `TomuxTabComponent` |
| Typing | `echo rel-$((6*7))` typed into the tab printed `rel-42` in the tmux pane |
| Window created in tmux, then both windows renamed | A second tab opened; the tabs showed `one` and `two`. One client |
| Quit Tabby (`HostAppService.quit()`) | Both windows kept, 0 clients |
| Restart | Both tabs restored as `one` and `two`, 2 windows, 1 client. Typing in the restored tab reached tmux |
| User close of tab `two` (`AppService.closeTab(tab, true)` inside `NgZone.run`) | Only window `two` killed (logged as "the user closed its tab"), tab removed, `one` kept |

Seen during the run, not caused by this change: in four of six runs, the restored tab that was not selected showed ` | one` in its header until it was selected once. It matches Tabby's split-tab title (`SplitTabComponent.updateTitle` joins the titles with ` | `) built while the tab has no focused pane. A development build of the same code showed it too. Closing a tab from a DevTools script outside `NgZone.run` killed the window and removed the tab from `AppService.tabs`, but the header stayed on screen, because Angular change detection did not run.

Not checked here: the production build on Windows or Linux, and the package installed from npm (task 7.8).

## Install from Tabby's plugin manager (change add-npm-release-pipeline, task 7.8), 2026-12-01

Reported by the user, not checked by Claude: on Windows 11 with Tabby 1.0.239, every step of task 7.8 succeeded. tomux 0.1.0 was found under Settings → Plugins and installed, `log.txt` showed `tomux plugin loaded v0.1.0` after the restart, and a tomux tab worked. The time until the plugin was listed was not recorded; npm's search API listed `tabby-tomux` 0.1.0 later the same day.

## Reconnect on click and focus (change reconnect-on-click-and-focus, tasks 5.2 and 5.3), 2026-12-05

Setup: Tabby 1.0.238 on macOS, started with `TOMUX_DEV=1`, its DevTools port and the separate data folder from `scripts/demo/setup.mjs` (variant `tmux`), which links this worktree in as the plugin. The real Tabby config and plugin link were not used. `log.txt` showed `tomux plugin loaded v0.1.0`. The host was the demo container from `scripts/demo/host.sh` (Debian 13, tmux 3.5a, `127.0.0.1:2222`), session `demo` with windows `@0`, `@1` and `@2`, one tab each. The connection was dropped by killing the container's `sshd-session` processes; its listening `sshd` and tmux kept running. Clicks and drags were DevTools mouse events; tab selection went through `AppService.selectTab()`. Each result was read from the tabs' `session.open`, `reconnectOffered` and `isDisconnectedByHand`, from `log.txt`, and from `tmux list-windows` / `list-clients` on the host.

| Check | Result |
|---|---|
| Drop with three tabs open | All three showed "Lost the connection to tmux" and offered a reconnect |
| Drag across the first lines of the active disconnected tab | The text stayed selected (`emo@my-server:~$ … Lost the connection to tmux…`), and the tab stayed disconnected 1.5 s later |
| Double click in the same tab | No reconnect. The row clicked was empty, so this shows the `detail > 1` rule, not a word selection |
| Single click in the terminal | After the 500 ms wait, only that tab reconnected (`reconnecting on a click`); the other two kept their offer |
| Select the second tab, then the third | Each reconnected when selected (`reconnecting on focus`). Windows `@0 @1 @2`, one client |
| Drop, then the active tab's `emitFocused()`, which is what Tabby calls when its window gains focus | The active tab reconnected. A real window-focus event could not be produced: macOS kept `isFocused()` false for the test window even after `app.focus({ steal: true })` |
| Disconnect by hand (`disconnect()`, what the hotkey calls), select another tab, select it again | It stayed disconnected. A click in it then reconnected it |
| Click on the bottom padding (the `content` element, outside the xterm screen) | Reconnected (this answers the design's open question) |
| Click on the right edge | That is xterm's scrollbar; Chromium fires no `click` for it, so no reconnect |

Backoff, with the host made to fail every connect (a temporary `ForceCommand /bin/false` drop-in, reloaded with SIGHUP), all tabs disconnected:

| Time | Action | Result in `log.txt` |
|---|---|---|
| 2.0 s | Click in tab `@2` | Tried at once and failed |
| 2.8 s | Select tab `@0` | `not reconnecting on focus … focus may try again in 2 s` |
| 5.1 s | Select tab `@1` | Tried and failed |
| 5.9 s | Select tab `@0` | `… try again in 4 s` |
| 10.2 s | Select tab `@0` | Tried and failed |
| 10.9 s | Select tab `@1` | `… try again in 8 s` |
| 12.3 s | Click in tab `@1` | Tried at once and failed |
| 13.0 s | Select tab `@2` | `… try again in 16 s` |
| 14.0 s | Host restored | |
| 14.8 s | Select tab `@0` | `… try again in 14 s`, no attempt |
| 16.1 s | Click in tab `@0` | Connected (`tmux connection opened`) |
| 17.0 s, 17.8 s | Select tabs `@1`, `@2` | Each reconnected at once on the shared connection |

At the end: windows `@0 @1 @2`, one client, no extra tabs. Each tab selection logged the "not reconnecting" line twice, because Tabby's split container emits focus twice per selection.

The first run of these checks found a bug, fixed before the results above: Tabby's split container emits focus on every click in a pane, so the click at the end of a drag-select reconnected through focus, past the selection check. Focus caused by a click or mouse move inside the tab is now left to the click rule (`PointerFocusFilter`, design D2).

Not checked: Windows and Linux, a real window-focus event, Tabby's "focus follows mouse" setting, and a profile that asks for a password.

## Redraws without trzsz transfer starts (change redraw-without-transfer-starts, task 3.2), 2026-12-06

Setup: Tabby 1.0.238 on macOS, started with `TOMUX_DEV=1` and driven through its DevTools port, with a separate data folder (`--user-data-dir` and `TABBY_CONFIG_DIRECTORY`) made by `scripts/demo/setup.mjs tmux`. The plugin folder held tomux and tabby-trzsz 1.0.9 (from npm, with its `trzsz` dependency), with trzsz's download folder set to a temporary folder. The SSH host was the demo host from `scripts/demo/host.sh` (Debian 13, tmux 3.5a) with trzsz py 1.1.8 installed by pip. Each check ran twice: once with tomux built from `main` (8ed9fba, without the fix) and once from this branch (d1a36f3), linked in turn as the plugin. "Redraw" means both quitting and relaunching Tabby (the restored tab adopts its window) and killing the host's SSH session processes, then pressing a key to reconnect. Results were read from the host with `tmux capture-pane` and `list-clients`, from `log.txt`, and by recording every piece the tomux session passed to Tabby's `emitOutput`.

| Check | Without the fix (8ed9fba) | With the fix (d1a36f3) |
|---|---|---|
| `tsz` of a 300 KB file in a tomux tab, before any redraw | Saved, md5 matches | Saved, md5 matches |
| Typing after a redraw of the pane with that `tsz` in its history | Dropped after both redraws. trzsz typed `#ACT:…` into the shell; Ctrl+C made it type `#fail:…` and typing worked again | Worked after both redraws. No `#ACT:` in the pane |
| `tsz` of a second 300 KB file after the redraws | Saved, md5 matches (after the Ctrl+C) | Saved, md5 matches |
| Pane with a trzsz marker line and 1,500 lines of 300+ characters (5,978 history rows), reconnect | 2 pieces, the largest 465,411 bytes, with the marker whole | 30 pieces, the largest 16,120 bytes, 465,424 bytes in all, marker broken by the NUL |
| The marker line on screen after the redraw | Shown | Shown, same text |
| `zmodem detection error` (`Maximum call stack size exceeded`) in `log.txt` | One per redraw: 2 in the long-history run, 2 in the trzsz run | None |
| Host at the end of each run | 1 window, 1 client | 1 window, 1 client |

Not checked: `trz` (upload), a `tsz` still waiting when the tab reconnects (design decision 3), Windows and Linux.

## Redraws skip Tabby's output filters (change redraw-bypasses-output-filters, task 5.2), 2026-12-13

Setup: Tabby 1.0.238 on macOS, started with `TOMUX_DEV=1` and driven through its DevTools port, with a separate data folder (`--user-data-dir` and `TABBY_CONFIG_DIRECTORY`) holding the `scripts/demo/setup.mjs tmux` profiles, this worktree linked in as the plugin, and tabby-trzsz 1.0.9 (with its `trzsz` dependency), whose download folder was a temporary folder. `log.txt` showed `tomux plugin loaded v0.1.0` on each of the 6 launches. The SSH host was the demo host from `scripts/demo/host.sh` (Debian 13, tmux 3.5a, `history-limit 10000`) with trzsz py 1.1.8, session `demo` with windows `@0` and `@1`, one tab each. "Restart-restore" means quitting and relaunching Tabby, then selecting the tab, which then adopts its window. "Reconnect" means killing the host's `sshd-session` processes, then pressing a key in the tab. To see which path each piece took, the pane session's `passOn` and `BaseSession.emitOutput` were wrapped from DevTools before the redraw. The screen was read from xterm's buffer, and the host from `tmux capture-pane`, `list-windows` and `list-clients`.

| Check | Result |
|---|---|
| `tsz` of a 300 KB file in a tomux tab, before any redraw | Saved, md5 matches |
| Restart-restore of the pane with that `tsz` in its history | 29 redraw pieces (398,650 bytes, largest 16,384) went straight to the output streams, the marker line among them; none went through `emitOutput`. The marker line on screen equals tmux's (`::TRZSZ:TRANSFER:S:1.1.8:…`). No freeze: typed `echo` ran. No `#ACT:` or `#fail:` in the pane |
| Reconnect of the same pane | 29 redraw pieces, all direct, none through `emitOutput`. Marker line shown once, unchanged. Typing worked. One client |
| `tsz` of a second 300 KB file after both redraws | Saved, md5 matches. Its marker went through `emitOutput` (469 live pieces) |
| Same pane after 1,500 lines of 300+ characters (9,020 history rows), reconnect, then restart-restore | 62 redraw pieces each time (942,905 bytes, largest 16,384), all direct. All 1,500 lines on screen in order, marker shown once, typing worked |
| `zmodem detection error` in `log.txt` | None, over all 6 launches. No other error lines |
| A pane printing a counter every 10 ms, restart-restore and adopt while it runs | 55 redraw pieces, then 467 live pieces, each live piece through `emitOutput`; the first live piece (`N1042…`) came 7 ms after the first redraw piece. On screen, `N1` to `N1504` with no duplicate and no gap. An earlier run of the same check, not logged, showed `L1` to `L1408` with no duplicate and no gap |
| Host at the end | 2 windows, 1 client |

Seen along the way: after a relaunch, Tabby showed the last tab (`@1`) as active even when the other tab was active at quit. This change does not touch tab selection, and it was not looked into further.

Not checked: whether any live output arrived while the session still held its output before release (the wrappers see pieces only after release, so both cases look the same), `trz` (upload), a `tsz` still waiting when the tab reconnects, other output-filtering plugins, Windows and Linux.
