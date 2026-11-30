<!-- SPDX-License-Identifier: GPL-3.0-only -->
# Recording the demo GIF

`doc/demo.gif` is recorded by a script, so it can be made again after UI changes. The script drives Tabby through its DevTools port and saves the screencast frames. It does not record the screen. It needs macOS, Docker, Node.js 22 or newer, ImageMagick (`magick`) and Tabby.

```sh
npm run build                       # the plugin Tabby will load
scripts/demo/host.sh                # start the demo host: Debian, tmux, SSH on 127.0.0.1:2222
node scripts/demo/record.mjs        # quit your own Tabby first; frames go to scripts/demo/.work/frames
node scripts/demo/make-gif.mjs      # writes doc/demo.gif
docker rm -f tomux-demo             # stop the demo host
```

- `host.sh` builds a throwaway container (`host/`) with user `demo` and key-only login. It generates the key into `scripts/demo/.work/`, which git ignores.
- `record.mjs` calls `setup.mjs`, which creates a separate Tabby data folder in `scripts/demo/.work/tabby-data`. It holds an SSH profile and a tomux profile for the demo host, the host's keys already trusted, and this repository linked in as the plugin. Tabby is started with `--user-data-dir` and `TABBY_CONFIG_DIRECTORY` pointing there, so your own Tabby config and plugins are not used or changed. Set `TABBY_APP` if `Tabby.app` is not in `/Applications` or `~/Applications`.
- The script types commands, clicks tabs and `+`, quits Tabby and starts it again. The captions, the "Tabby is closed" card and the click ripple are elements it adds to the page while recording; the plugin has none of them.
- `make-gif.mjs` keeps each frame's real on-screen time, drops frames shorter than 50 ms and shortens the gap while Tabby restarts.
