# AGENTS.md

tomux is a Tabby plugin: an Angular module that Tabby loads at runtime. It runs tmux in control mode and shows each tmux window as a native Tabby tab.
Upstream: https://github.com/Eugeny/tabby. Its docs are thin, so read its source (tabby-core, tabby-terminal, tabby-ssh) or the typings in `node_modules/tabby-*` for APIs.
User-facing behaviour and setup are in `README.md`.

## Commands
- Install: `npm ci --ignore-scripts` (tabby-ssh's `postinstall` fails on Windows, and no dependency needs its install script)
- Build: `npm run build` (webpack, production mode → `dist/index.js`, no source map)
- Watch: `npm run watch` (development mode, with source map)
- Test: `npm test` (vitest, `src/**/*.spec.ts` and `site/**/*.spec.ts`)
- Typecheck: `npm run typecheck`
- Package check: `npm run check:package` (fails unless `npm pack` would ship exactly `package.json`, `README.md`, `LICENSE`, `NOTICE` and `dist/index.js`)
- Release: pushing a `vX.Y.Z` tag publishes to npm through `.github/workflows/release.yml`. See `doc/RELEASING.md`.
- Run in Tabby: link the repo into Tabby's `plugins/node_modules/tabby-tomux` (see README, "Loading the plugin into Tabby from source"). Restart Tabby after each build. Check that `log.txt` in Tabby's data folder contains `tomux plugin loaded v<version>`. Don't use `TABBY_PLUGINS`.
- Start Tabby with `TOMUX_DEV=1` to expose `window.__tomuxDev` (`injector`, the `tomux` service and `TomuxTabComponent`) to DevTools scripts. Code run from DevTools is outside Angular's zone: wrap calls that change the UI in `injector.get(NgZone).run(...)`, or the page won't update.
- Website: `npm run site` builds `site/` into `_site/`. Links start with `/`, so preview it through a web server: `python3 -m http.server -d _site`. `.github/workflows/pages.yml` deploys it to `tabby-tomux.dariomarcelino.com` on pushes to `main` that touch `site/` or the demo GIFs. Pages, their metadata and FAQs are listed in `site/pages.mjs`, their bodies are in `site/content/`. The GIFs are copied from `doc/` at build time; don't add a second copy. The build fails on a broken internal link or `#fragment`, or a duplicate `id`. `site/site.spec.ts` runs with `npm test`.

## Rules
- Everything listed in `externals` in `webpack.config.mjs` comes from the host at runtime. Never bundle it. Keep these packages in peerDependencies/devDependencies only.
- The build fails if code from any npm package would be bundled into `dist/index.js`. Bundling one has to be a deliberate change that also ships its licence notice and checks that its licence is compatible with GPL-3.0.
- The version is written only in `package.json`. webpack passes it to the bundle, and vitest to the specs, as `__TOMUX_VERSION__`; code reads it through `src/version.ts`. Never write it anywhere else.
- tabby-ssh is the exception: Tabby does not share its instance with plugins. Load it only through `src/tabbyAdapter.ts`, never with a plain `require('tabby-ssh')`.
- Use Tabby's public providers, registered with `multi: true` in `src/index.ts`. Any use of Tabby internals (hidden APIs, deep imports) goes in `src/tabbyAdapter.ts` and nowhere else.
- Angular (15) and RxJS (7) versions must match the Tabby release we target. Check upstream before upgrading any of them.
- Profile options get their defaults in `configDefaults` in `src/profileProvider.ts`.
- The website (`site/`) summarises `README.md`. A change to user-visible behaviour, requirements or limits updates the site in the same change, including the comparison tables when it changes what tomux can do. Statements about other tools on the comparison pages need a link to that tool's own documentation. Pitch the outcome (a remote machine with local tabs); tmux is how it works, not the headline.
- Keep the package name `tabby-tomux`, the `tabby-plugin` keyword and the `author` field in `package.json`. Tabby silently skips a plugin without `author`.
- Every source file starts with `// SPDX-License-Identifier: GPL-3.0-only`. A file ported from tmux-integrated keeps a header naming its origin and gets a line in `NOTICE`.
- The plugin must work on every OS Tabby runs on. tmux runs only on the remote host over Tabby's SSH, never as a local process.
- Planned work goes through OpenSpec (`openspec/changes/`). Tick off tasks in that change's `tasks.md` as you finish them.
- Public repo: no secrets, tokens, hostnames, internal URLs or personal paths in code, fixtures, docs or commit messages. Machine-specific settings go in `.env.local`, which git ignores.
- Don't bump the version or publish to npm unless asked.
- Commit messages and PR titles you write follow Conventional Commits: `type(scope): description`. Types: `feat`, `fix`, `refactor`, `test`, `docs`, `build`, `ci`, `chore`. The scope is optional and names the area changed, e.g. `tmux`, `adapter`, `ssh`, `tabs`, `profile`, `recovery`, `openspec`, `testing`. Write the description in the imperative, lowercase, with no trailing period. Examples: `fix(tmux): retry an empty tmux -V reply once`, `docs(openspec): archive recover-failed-connect`, `docs(testing): record the macOS Tabby run`. Leave git's generated merge messages as they are.
- Never claim more than is true.

## Done means
`npm run typecheck`, `npm test`, `npm run build` and `npm run check:package` pass, and the build shows no new warnings. New behaviour comes with unit tests; `src/tmux/fakeTmux.testing.ts` stands in for tmux.
State whether you tested the change in a running Tabby against a real tmux. If you did, record the results in `doc/TESTING.md`. If you couldn't, say so.
