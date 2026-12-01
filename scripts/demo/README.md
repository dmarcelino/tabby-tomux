<!-- SPDX-License-Identifier: GPL-3.0-only -->
# Recording the demo GIF

The README's GIFs are recorded by scripts, so they can be made again after UI changes. The scripts drive Tabby through its DevTools port and save the screencast frames. They do not record the screen. They need macOS, Docker, Node.js 22 or newer, ImageMagick (`magick`) and Tabby.

- `doc/demo.gif`, at the top of the README, is for people who want a remote terminal that feels local. It is recorded by `record.mjs`.
- `doc/demo-tmux.gif`, under "Already use tmux?", shows tmux commands driving the tabs. It is recorded by `record-tmux.mjs`.

```sh
npm run build                                   # the plugin Tabby will load
scripts/demo/host.sh                            # start the demo host: Debian, tmux, SSH on 127.0.0.1:2222
node scripts/demo/record.mjs                    # quit your own Tabby first; frames go to scripts/demo/.work/frames
node scripts/demo/make-gif.mjs --slow 1.33      # writes doc/demo.gif, played 33% slower
node scripts/demo/record-tmux.mjs               # the tmux-user demo, into the same frames folder
node scripts/demo/make-gif.mjs doc/demo-tmux.gif
docker rm -f tomux-demo                         # stop the demo host
```

- `host.sh` builds a throwaway container (`host/`) with user `demo`, host name `my-server` and key-only login. It generates the key into `scripts/demo/.work/`, which git ignores. The container also runs a fake web app that writes `~/app/logs/app.log`, and has a fake build, `~/app/build.sh`, that runs for about four minutes. The prompt sets the tab title to the current folder, as the README's tip does.
- Both scripts call `setup.mjs`, which creates a separate Tabby data folder in `scripts/demo/.work/tabby-data`. It holds the demo profiles, the host's keys already trusted, and this repository linked in as the plugin. Tabby is started with `--user-data-dir` and `TABBY_CONFIG_DIRECTORY` pointing there, so your own Tabby config and plugins are not used or changed. Set `TABBY_APP` if `Tabby.app` is not in `/Applications` or `~/Applications`.
  - For `record.mjs`, the default profile is a local shell, `laptop`, with a neutral prompt (`local-bashrc`), so no real user, machine or folder name is filmed. The tomux profile is `my-server`, on session `work`, and its SSH profile is `my-server (SSH login)`. After the server tab opens, the script makes `my-server` the default profile, as README Setup step 3 describes, so that `+` opens tabs on the server. That step does not show on screen.
  - For `record-tmux.mjs`, the default profile is the tomux profile `demo`, on session `demo`, so Tabby connects at start.
- The scripts click the tab bar's buttons, the profile selector and tabs, type commands, press real keys (⌘R to rename, ⌘C to copy), scroll with the mouse wheel and select by dragging. They quit Tabby and start it again. The captions, the cards and the click ripple are elements they add to the page while recording; the plugin has none of them. Shared helpers are in `lib.mjs`.
- `make-gif.mjs` keeps each frame's real on-screen time, drops frames shown under 0.1 s, shortens the gap while Tabby restarts and uses one colour palette for all frames. `--slow <factor>` holds every frame that many times as long. `doc/demo.gif` uses `--slow 1.33` so its steps are easier to follow; `doc/demo-tmux.gif` plays at recorded speed.
