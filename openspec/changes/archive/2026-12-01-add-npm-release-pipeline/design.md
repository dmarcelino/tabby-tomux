# Design

## Context

See proposal.md (Why) for the motivation. Current state, checked on 2026-11-30:

- **Repo and GitHub:**
  - The repo is public and has no `.github/` folder.
  - The `main` ruleset exists but is disabled. There are no environments and no tags.
  - Secret scanning and push protection are on.
- **`package.json`:**
  - Already has name `tabby-tomux`, keyword `tabby-plugin`, `author`, `main: dist/index.js` and license `GPL-3.0-only`.
  - Has version `0.0.1`, `files: [dist, typings, LICENSE, NOTICE]` and `typings: typings/index.d.ts`. The `typings/` folder isn't created by the build.
  - Has no `repository` `git+` prefix, `homepage`, `bugs` or publish-time build.
- **`npm view tabby-tomux`** returns 404, so the name is free.
- **`webpack.config.mjs`:**
  - Exports a fixed object with `mode: 'development'` and `devtool: 'source-map'`.
  - Has no `output.clean`: a production build next to an old development build left the old `index.js.map` in `dist/`.
  - A trial `webpack --mode production` build compiles with no warnings.
- **What the bundle holds:** only `src/` modules. Everything else is external: `@angular/*`, `rxjs`, `tabby-*` and Node built-ins. `@xterm/headless` is imported only by `src/paneRedraw.spec.ts` and `src/shortPane.spec.ts`.
- **Tests:** vitest runs `src/**/*.spec.ts` directly from TypeScript, not through webpack.
- **Load line:** `src/index.ts` logs `tomux plugin loaded` through Tabby's `LogService`, which writes to `log.txt` in Tabby's data folder.
- **How Tabby finds plugins:** its plugin manager searches npm for `keywords:tabby-plugin`, keeps names starting with `tabby-`, and lists them without the prefix. Its loader skips a package with no `author`.
- **Prior art:** tabby-bell-indicator and tabby-drop-n-paste published 0.1.0 with the same pipeline on 2026-11-26 and 2026-11-29, both with provenance and both installed from Tabby's plugin list.

## Goals / Non-Goals

**Goals:**
- Reuse the reference pipeline unchanged where it applies, so all three plugins release the same way.
- The npm-capable job publishes only the bytes `verify` checked, and runs no repo code or dev dependency.
- One place for the version, so a release is `npm version` plus a push.

**Non-Goals:**
- Automating GitHub or npm settings. They are one-time manual steps, documented in `doc/RELEASING.md`.
- Pre-release channels. Every release goes to `latest`.
- Testing on several Node versions. The plugin runs in Tabby's Electron.
- A test that loads the built bundle with stubbed host packages. Worth doing later, but separate.

## Decisions

### D1. Copy the reference's release workflow

`release.yml` triggers on a push of a `v*.*.*` tag and has three jobs:

1. **`verify`** (`contents: read`, no secrets, no cache):
   - the tag equals `v` + the `package.json` version;
   - npm is 11.5.1 or newer;
   - `npm ci --ignore-scripts`, then typecheck, test and build;
   - `npm pack --json --pack-destination "$RUNNER_TEMP/pkg"`, then `scripts/check-package.mjs` on its output (D3);
   - upload the single `.tgz`.
2. **`publish`** (`needs: verify`, `environment: npm`, `id-token: write`):
   - no checkout and no `npm ci`;
   - download the tarball and run `npm publish "<abs path>.tgz" --provenance --access public`, with `NODE_AUTH_TOKEN: ${{ secrets.NPM_TOKEN }}`;
   - once the secret is deleted the value is empty, and npm uses trusted publishing.
3. **`github-release`** (`needs: publish`, `contents: write`): `gh release create "$TAG" --verify-tag --generate-notes --title "$TAG"`, skipped if the release exists.

Hardening is the reference's:
- actions pinned to the same SHAs (checkout v7.0.1, setup-node v7.1.0, upload-artifact v7.0.2, download-artifact v8.0.2);
- top-level `permissions: {}`, `persist-credentials: false` and `package-manager-cache: false`;
- context passed through `env:`, never inline `${{ }}` inside `run:`;
- `concurrency: release-${{ github.ref }}` without cancelling, and `defaults.run.shell: bash`;
- SPDX header `GPL-3.0-only`.

`--access public` is in from the start, because bell-indicator's first run failed without it. The tarball is published by absolute path, because npm reads a relative `dir/x.tgz` as a GitHub shorthand.

*Why not something new:* the reference has been proven end to end twice this week. Its reasoning (least privilege, publish the checked bytes, a release step that can be re-run) applies here unchanged.

### D2. CI: the reference's matrix, with build and package check

`ci.yml` runs on `pull_request` and on `push` to `main`:
- matrix `ubuntu-latest`, `macos-latest`, `windows-latest`, with `fail-fast: false`;
- Node 24 with npm cache;
- `npm ci --ignore-scripts`, `npm run typecheck`, `npm test`, `npm run build`, `npm run check:package`. `--ignore-scripts` because `tabby-ssh`'s `postinstall` (`run-script-os`) has no Windows variant and fails on the Windows runner; no dependency needs its install script to build or test;
- `permissions: contents: read`;
- concurrency that cancels superseded pull request runs only.

Unlike drop-n-paste, tomux's `npm test` doesn't build, so build is its own step. The job name stays `Check (<os>)`, the context name that `add-repo-security` makes required.

### D3. Exact package contents, checked by one script

- **`files`:** `["dist/index.js", "README.md", "LICENSE", "NOTICE"]`. npm always adds `package.json`.
- **`typings`:** removed. Nothing imports tomux's types. `declaration` in `tsconfig.json` stays, so typecheck is unchanged.
- **`scripts/check-package.mjs`:** adapted from drop-n-paste, with SPDX header `GPL-3.0-only`. It reads `npm pack --json` output on stdin. It fails, with one line per problem, unless the file list is exactly `package.json`, `README.md`, `LICENSE`, `NOTICE`, `dist/index.js`. If its input isn't that JSON, it fails and prints what it got.
- **`check:package`:** `npm pack --dry-run --json | node scripts/check-package.mjs`, used by CI and locally. The release runs the script on the real tarball.

NOTICE ships because it carries the GPL attribution for the code ported from tmux-integrated.

*Alternative:* the bell-indicator inline `tar | grep` in `release.yml` only. It runs only on release day and only on Linux.

### D4. Production build, development watch

`webpack.config.mjs` exports `(env, argv) => config`:
- **mode:** `argv.mode ?? 'production'`;
- **source map:** `devtool: 'source-map'` only in development;
- **minifying:** `optimization.minimize: false`, so stack traces in `log.txt` and DevTools stay readable without a map;
- **clean:** `output.clean: true`, so no old build output can reach a manual publish.

The scripts become `build: webpack --color` and `watch: webpack --mode development --color --watch`. The Angular plugin, loaders and externals don't change.

*Why it needs a Tabby check:* production mode adds module concatenation and tree shaking on top of the Angular JIT/linker setup. The trial build compiles cleanly, but only a running Tabby shows that the profile, the tabs and the `TOMUX_DEV` hook still work.

### D5. Bundle guard instead of a licence file

A small webpack plugin in `webpack.config.mjs` checks each compilation. If a module's resource path is inside `node_modules`, it adds a compilation error naming the package. The guard covers the whole module tree, including concatenated modules.

Because it adds an error rather than a warning, both `npm run build` and the release fail.

*Why not drop-n-paste's `THIRD-PARTY-LICENSES.txt`:* tomux bundles no npm package today, so the file would be empty. If one is ever needed, the guard forces that change to also decide how its licence ships (NOTICE or a generated file) and whether the licence is GPL-compatible.

*Alternative:* a bundle-loading test, as drop-n-paste has. That checks more but is a larger piece of work. Listed as a non-goal.

### D6. Version from `package.json` at build time

- **webpack:** reads `version` from `package.json` and passes it as `__TOMUX_VERSION__` through `DefinePlugin`.
- **vitest:** `vitest.config.mjs` defines the same constant from `package.json`, so the specs see the real value.
- **`src/version.ts`:** declares `__TOMUX_VERSION__` and exports `TOMUX_VERSION`.
- **`src/index.ts`:** logs `tomux plugin loaded v${TOMUX_VERSION}`. The existing `tomux plugin loaded` check in README and AGENTS.md still matches.
- **Spec:** `src/version.spec.ts` checks that `TOMUX_VERSION` equals `package.json`'s version.

*Alternative:* `import { version } from '../package.json'`. It needs `resolveJsonModule`, and webpack would bundle the whole `package.json`.

### D7. First version 0.1.0, set in this change

`npm version 0.1.0 --no-git-tag-version` updates `package.json` and `package-lock.json` in this change's PR. The tag is created later, on the merge commit.

*Why not publish 0.0.1:* the reference plugins started at 0.1.0. 0.0.x says "not meant for use", which is wrong for the first version users can install.

### D8. `package.json` metadata

- `repository.url`: `git+https://github.com/dmarcelino/tabby-tomux.git`. npm provenance compares it to the GitHub repo, case-sensitively.
- `homepage`: `https://github.com/dmarcelino/tabby-tomux#readme`.
- `bugs.url`: `https://github.com/dmarcelino/tabby-tomux/issues`.
- `scripts.prepublishOnly`: `npm run typecheck && npm test && npm run build`.

`keywords` stays `["tabby-plugin"]`. `author` and `peerDependencies` stay as they are: bell-indicator keeps peers and installs fine from Tabby.

### D9. Bootstrap 0.1.0 with a token, then trusted publishing

As in both references:
- **0.1.0:** a granular, short-lived npm token goes into the `npm` environment's secret `NPM_TOKEN`. Only the `publish` job can read it, and only for `v*` tags. It is deleted and revoked as soon as `publish` passes.
- **Before 0.1.1, at most 2 days before tagging it:**
  `npm trust github tabby-tomux --file release.yml --repo dmarcelino/tabby-tomux --env npm --allow-publish`.
  Then turn on "Require two-factor authentication and disallow tokens" for the package.
- **The `npm` environment** has no reviewers and allows deployments only from tags matching `v*`.

### D10. Documentation

- **`doc/RELEASING.md`:** drop-n-paste's `docs/RELEASING.md` with the names changed. The after-release check reads Tabby's `log.txt` for `tomux plugin loaded v<version>`. The tag ruleset section points to `add-repo-security`, which creates it.
- **README:**
  - a new **Install** section before Setup: Settings → Plugins, search `tomux`, Install, restart;
  - "Loading the plugin into Tabby" becomes the from-source path, with a warning to remove a plugin-manager copy first, because both use the same folder;
  - the Development section names CI and links to `doc/RELEASING.md`.
- **`AGENTS.md`:**
  - Commands gets `check:package` and the release pointer;
  - Rules: the version lives only in `package.json`, and webpack fails if an npm package gets bundled;
  - "Done means" adds `npm run check:package`.

## Risks / Trade-offs

- **[Risk] The production build breaks something at runtime** (the Angular JIT, decorators, `__non_webpack_require__` in `tabbyAdapter.ts`, or the `TOMUX_DEV` hook).
  → A task checks it in a running Tabby against a real tmux before the PR merges. If it fails, fall back to development mode without `devtool` and record why.
- **[Risk] Tests fail on Windows or macOS** the first time CI runs them. drop-n-paste needed a separate commit for this.
  → Fix the test when its own assumption is at fault. If a failure shows a plugin bug, stop and ask: the plugin must work on every OS.
- **[Risk] `repository.url` or the trusted-publisher fields don't match**, and npm only checks at publish.
  → Use the exact strings in D8 and D9. The 0.1.0 bootstrap runs the same provenance check.
- **[Risk] Tagging before the `Release tags` ruleset exists**, so a published version's tag could be moved.
  → The first-release tasks require the ruleset from `add-repo-security` to be active.
- **[Risk] The token-publishing sunset (January 2027) arrives before 0.1.0.**
  → `doc/RELEASING.md` says to check npm's current guidance first. If tokens can no longer publish, the fallback is a manual first publish with 2FA from a clean checkout, then trusted publishing. That 0.1.0 would have no provenance, against the spec, so it needs the maintainer's explicit decision.
- **[Trade-off] Pinned actions have no updater until `add-repo-security` adds Dependabot.** Acceptable for the short gap between the two changes.
- **[Trade-off] Tabby's listing can't be checked in CI.** It depends on npm's search index. It is checked by hand after each release and recorded in `doc/TESTING.md`.

## Migration Plan

1. Merge this change. CI runs on the PR and on `main`.
2. Apply `add-repo-security`, at least its `Release tags` ruleset. Its required-checks rule needs `ci.yml` to have run on `main`.
3. Create the `npm` environment and the bootstrap `NPM_TOKEN` secret.
4. Tag `v0.1.0` on `main` and push it. Then delete and revoke the token.
5. Check provenance, install from Tabby's plugin list, and record the result in `doc/TESTING.md`.
6. Before 0.1.1: set up trusted publishing and disallow tokens.

Rollback: delete the workflows to stop releases. Published versions stay on npm: fix forward and `npm deprecate` a bad version.
