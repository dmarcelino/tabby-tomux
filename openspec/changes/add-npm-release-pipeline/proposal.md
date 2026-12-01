# Proposal

## Why

The only way to install tomux today is to clone the repo, build it and link it into Tabby's plugins folder by hand. Tabby's plugin manager (Settings → Plugins) lists third-party plugins by searching npm for the `tabby-plugin` keyword and a `tabby-` name prefix, so tomux has to be on npm before users can install it from Tabby.

The package isn't ready to publish yet:
- Nothing builds it at publish time. `npm pack --dry-run` in a clean checkout lists only `LICENSE`, `NOTICE`, `README.md` and `package.json`, so the package would contain no plugin code.
- After a local build, `files: ["dist", "typings", …]` would also ship the source map (241 kB, more than the 212 kB bundle) and `.d.ts` files that nothing uses.
- The build runs in webpack's development mode.
- Nothing stops a third-party npm package from being bundled into `dist/index.js` without anyone noticing. Today none is: the bundle holds only tomux's own code and imports everything else from Tabby. `@xterm/headless` is used only by tests.
- The version (`0.0.1`) appears nowhere at runtime, so nobody can tell which version Tabby loaded.

tabby-bell-indicator and tabby-drop-n-paste use a release pipeline that has worked end to end. This change brings it to tomux.

Timing: npm has announced that publishing directly with a token ends in January 2027. The first release uses a short-lived token, because trusted publishing can only be set up for a package that already exists, so 0.1.0 should be published before then.

## What Changes

- **Package contents:**
  - `prepublishOnly` builds first, so a manual publish can't ship without `dist/`.
  - `files` becomes an exact list: `dist/index.js`, `README.md`, `LICENSE`, `NOTICE`.
  - `typings` is removed.
  - `scripts/check-package.mjs` and `npm run check:package` fail unless `npm pack` would ship exactly those files plus `package.json`.
- **Build:**
  - `npm run build` produces a production bundle, not minified and without a source map.
  - `npm run watch` stays in development mode with source maps.
  - webpack empties `dist/` before each build.
- **Bundle guard:** the build fails if an npm package is bundled into `dist/index.js`. Bundling one later then has to be a deliberate change that also ships its licence notice.
- **Version:**
  - First public release is **0.1.0**. `package.json` moves from `0.0.1` to `0.1.0` in this change.
  - The version is written only in `package.json`. The build passes it to the bundle, and the load line in Tabby's log becomes `tomux plugin loaded v<version>`.
- **`package.json` metadata:** `repository` (`git+https://…`, matching the GitHub repo exactly), `homepage` and `bugs`.
- **CI (`.github/workflows/ci.yml`):** runs typecheck, tests, build and the package check on Linux, macOS and Windows for every pull request and every push to `main`.
- **Release (`.github/workflows/release.yml`):** runs when a `vX.Y.Z` tag is pushed. It:
  1. checks the tag against `package.json`;
  2. runs the same checks and checks the packed tarball;
  3. publishes that tarball to npm with provenance, from a GitHub environment that only `v*` tags can use;
  4. creates a GitHub Release with generated notes.
- **npm authentication:**
  - 0.1.0 is published by the workflow with a short-lived token, deleted and revoked right after.
  - From 0.1.1 on, releases use trusted publishing (OIDC), and token publishing is turned off for the package.
- **Docs:**
  - `README.md` gets an Install section (Tabby → Settings → Plugins → search `tomux`) and a pointer to the release docs.
  - New `doc/RELEASING.md`: one-time setup, each release, after-release checks and recovery.
  - `AGENTS.md`: the release, version and bundling rules, and `check:package` under "Done means".

Not in scope (see `add-repo-security`):
- Dependabot, including updates for the pinned GitHub Actions;
- `SECURITY.md`;
- the `Release tags` and `main` rulesets;
- GitHub security settings.

The `Release tags` ruleset must be active before 0.1.0 is tagged (see design.md, Migration Plan).

Also not in scope:
- a project website;
- a test that loads the built bundle;
- `CHANGELOG.md` or release bots;
- any change to tomux's runtime behaviour other than the version in the log line.

## Capabilities

### New Capabilities
- `plugin-release`: how the plugin is checked, packaged and published to npm so that Tabby's plugin manager can list and install it, and how each published version is traced to its source commit.

### Modified Capabilities
<!-- None: tomux's tmux, tab and profile behaviour is unchanged. -->

## Impact

- **Repo files:**
  - changed: `package.json`, `package-lock.json` (version), `webpack.config.mjs`, `vitest.config.mjs`, `src/index.ts`, `README.md`, `AGENTS.md`;
  - new: `src/version.ts` and its spec, `scripts/check-package.mjs`, `.github/workflows/ci.yml`, `.github/workflows/release.yml`, `doc/RELEASING.md`.
- **Runtime:** the bundle is built in production mode, and the log line includes the version. No other behaviour changes, but the production build has to be checked in a running Tabby before the first tag.
- **External systems:**
  - npm: a new public package `tabby-tomux` (the name is free, `npm view` returns 404), its trusted-publisher setup and its publishing-access setting;
  - GitHub: Actions, an `npm` environment, and a temporary environment secret for the first publish.
  These are changed by the maintainer, or by an agent only after the maintainer confirms each step.
- **Dependencies:** none added to `package.json`. The workflows use GitHub-hosted runners, Node 24 and npm ≥ 11.5.1.
