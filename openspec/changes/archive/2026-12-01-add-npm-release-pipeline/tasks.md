# Tasks

Steps marked **[user]** need the maintainer's npm or GitHub login, 2FA, a secret or a running Tabby. When one comes up, Claude asks for it with these exact steps and waits. Steps marked *(after confirmation)* change something outside the repo: Claude shows what it will run and waits for a yes.

## 1. Build and version

- [x] 1.1 Make `webpack.config.mjs` a function of `(env, argv)` (design D4):
  - mode `argv.mode ?? 'production'`;
  - `devtool: 'source-map'` only in development;
  - `optimization.minimize: false` and `output.clean: true`.

  Set `scripts.watch` to `webpack --mode development --color --watch`.

  Verify:
  - after `npm run build`, `dist/` holds only `index.js`, and the build shows no warnings;
  - `npm run watch` writes `index.js` and `index.js.map` (stop it after the first build).
- [x] 1.2 Add the bundle guard (design D5): a webpack plugin that adds a compilation error naming each package whose module resource is inside `node_modules`, including inside concatenated modules.

  Verify:
  - `npm run build` passes;
  - temporarily importing `@xterm/headless` from `src/index.ts` fails the build and names `@xterm/headless`;
  - revert that import afterwards.
- [x] 1.3 Inject the version (design D6):
  - `DefinePlugin` in webpack and `define` in `vitest.config.mjs`, both reading `package.json`;
  - `src/version.ts` exporting `TOMUX_VERSION`, with the SPDX header;
  - `src/version.spec.ts` checking that it equals `package.json`'s version;
  - `src/index.ts` logs `tomux plugin loaded v${TOMUX_VERSION}`.

  Verify:
  - `npm run typecheck` and `npm test` pass;
  - `grep -c "tomux plugin loaded v" dist/index.js` is 1 after a build;
  - `grep -rn "0\.0\.1\|0\.1\.0" src/` finds nothing.
- [x] 1.4 Set the version to 0.1.0 with `npm version 0.1.0 --no-git-tag-version` (design D7). Verify:
  - `npm pkg get version` prints `"0.1.0"`;
  - `package-lock.json` has `0.1.0` for the root package;
  - no git tag was created.
- [x] 1.5 **[user]** Check the production build in a running Tabby against a real tmux:
  1. Build, restart Tabby (started with `TOMUX_DEV=1`), and open the tomux profile.
  2. Check that `log.txt` has `tomux plugin loaded v0.1.0`.
  3. Check that tabs open, take input, close and restore as before.
  4. Check that `window.__tomuxDev` exists in DevTools.

  Verify: record the date, OS, Tabby and tmux versions and the results in `doc/TESTING.md`. If anything fails, stop and follow design.md, Risks, before going on.

  Done 2026-12-01 by Claude, driving Tabby 1.0.238 on macOS through its DevTools port against tmux 3.5a on the demo host. All checks passed; see `doc/TESTING.md`, "Production build".

## 2. Package metadata and contents

- [x] 2.1 In `package.json` (design D3, D8):
  - add `repository` (`git+https://github.com/dmarcelino/tabby-tomux.git`), `homepage` and `bugs`;
  - set `files` to `["dist/index.js", "README.md", "LICENSE", "NOTICE"]` and remove `typings`;
  - add `scripts.prepublishOnly` (`npm run typecheck && npm test && npm run build`) and `scripts.check:package` (`npm pack --dry-run --json | node scripts/check-package.mjs`);
  - keep `name`, `keywords`, `author`, `main`, `license` and `peerDependencies`.

  Verify: `npm pkg get repository.url homepage bugs.url` prints the three GitHub URLs.
- [x] 2.2 Add `scripts/check-package.mjs`, adapted from tabby-drop-n-paste with SPDX `GPL-3.0-only`. The expected list is exactly `package.json`, `README.md`, `LICENSE`, `NOTICE`, `dist/index.js` (design D3). Verify:
  - `npm run build && npm run check:package` passes;
  - with `"dist"` put back in `files` and a source map present (from `npm run watch`), it fails and names `dist/index.js.map`;
  - with `NOTICE` removed from `files`, it fails and names `NOTICE`;
  - `echo nope | node scripts/check-package.mjs` fails.
- [x] 2.3 Check the manual publish path: after `rm -rf dist`, `npm publish --dry-run` runs typecheck, tests and build first, and lists only the five files. Verify by its output.

## 3. CI workflow

- [x] 3.1 Add `.github/workflows/ci.yml` (design D2):
  - triggers: `pull_request`, and `push` to `main`;
  - job name `Check (${{ matrix.os }})`, matrix ubuntu/macOS/Windows, `fail-fast: false`, Node 24 with npm cache;
  - steps: `npm ci --ignore-scripts`, typecheck, test, build, `check:package`;
  - `permissions: contents: read`; concurrency that cancels only superseded pull request runs;
  - the reference's SHA pins, checkout with `persist-credentials: false`, SPDX header.

  Verify: `actionlint` and `zizmor` report no findings. Ask before installing either if it is missing.

## 4. Release workflow and maintainer docs

- [x] 4.1 Add `.github/workflows/release.yml` with the `verify` job (design D1):
  - trigger: tags `v*.*.*`; top-level `permissions: {}`;
  - concurrency per ref without cancelling; `shell: bash`; no cache;
  - checks: tag (via `env`) equals the version, and npm ≥ 11.5.1;
  - `npm ci --ignore-scripts`, typecheck, test, build;
  - pack into `$RUNNER_TEMP/pkg`, `check-package.mjs` on the JSON, exactly one `.tgz`, upload with 7-day retention.

  Verify:
  - `actionlint` and `zizmor` report no findings;
  - the tag-check commands, run locally, fail for `GITHUB_REF_NAME=v9.9.9` and pass for `v0.1.0`.
- [x] 4.2 Add the `publish` job (design D1, D9):
  - `needs: verify`; `environment: { name: npm, url: https://www.npmjs.com/package/tabby-tomux }`;
  - permissions `contents: read`, `id-token: write`;
  - setup-node with `registry-url` and `package-manager-cache: false`, plus the npm version check;
  - download the artifact, then `npm publish "<abs tgz>" --provenance --access public` with `NODE_AUTH_TOKEN: ${{ secrets.NPM_TOKEN }}`;
  - no checkout, no `npm ci`.

  Verify: `actionlint` and `zizmor` report no findings, and the job runs no repo code.
- [x] 4.3 Add the `github-release` job: `needs: publish`, `contents: write`; skip if `gh release view "$TAG"` succeeds, otherwise run `gh release create "$TAG" --verify-tag --generate-notes --title "$TAG"`. Verify:
  - `actionlint` and `zizmor` report no findings;
  - `grep -L SPDX-License-Identifier .github/workflows/*.yml` lists nothing.
- [x] 4.4 Add `doc/RELEASING.md` (design D10), adapted from tabby-drop-n-paste's `docs/RELEASING.md`. It covers:
  - how a release runs, and the re-run rules;
  - one-time setup: npm 2FA, the `npm` environment, and the tag ruleset (created by `add-repo-security`);
  - the 0.1.0 token bootstrap and its January 2027 deadline;
  - trusted publishing before 0.1.1;
  - each release, and the checks after each release (`log.txt` line `tomux plugin loaded v<version>`, provenance, GitHub Release, Tabby listing, `doc/TESTING.md`);
  - recovery when something fails.

  Verify:
  - every name, file and environment matches the workflows;
  - `npm help trust` shows the flags used;
  - no secret, token, hostname or personal path in the file.

## 5. README and AGENTS.md

- [x] 5.1 In `README.md` (design D10):
  - add **Install** before Setup: Settings → Plugins, search `tomux`, Install, restart; a new release can take a while to be listed;
  - present "Loading the plugin into Tabby" as installing from source, with a warning to remove a plugin-manager copy first;
  - in Development, add one line on CI and a link to `doc/RELEASING.md`.

  Verify: the listed name matches the plugin manager (`tabby-` prefix stripped), and the link resolves.
- [x] 5.2 In `AGENTS.md`, add:
  - under Commands: `npm run check:package` and the release pointer to `doc/RELEASING.md`;
  - under Rules: the version lives only in `package.json` and webpack passes it to the bundle; the build fails if an npm package gets bundled, so bundling one means also shipping its licence notice and checking it is GPL-3.0-compatible;
  - under "Done means": `npm run check:package`.

  Verify: `CLAUDE.md` (a symlink to `AGENTS.md`) shows the same text.

## 6. Local gate and pull request

- [x] 6.1 Run the full local gate. Verify:
  - `npm run typecheck`, `npm test`, `npm run build` and `npm run check:package` pass, with no build warnings;
  - `openspec validate add-npm-release-pipeline --strict` passes.
- [x] 6.2 *(after confirmation)* Commit with a Conventional Commits message (for example `build: add the npm release pipeline`), push the branch and open the PR. Verify:
  - `gh pr checks` shows `Check (ubuntu-latest)`, `Check (macos-latest)` and `Check (windows-latest)` passing;
  - `gh run list --workflow release.yml` is empty.

  Done 2026-12-01: PR #28. The first Windows run failed in `npm ci` on `tabby-ssh`'s `postinstall`, so both workflows now use `npm ci --ignore-scripts`; after that all three checks passed. `gh run list --workflow release.yml` returns 404 because the workflow is not on `main` yet, so it has never run.

  If a test fails only on Windows or macOS, follow design.md, Risks.
- [x] 6.3 **[user]** Review and merge the PR. Verify: `git switch main && git pull --ff-only` shows the merge, and `ci.yml` passed on `main`.

  Done 2026-12-01: #28 merged; `ci.yml` passed on `main` at its merge commit.

## 7. First release, 0.1.0

- [x] 7.1 Check the precondition: the `Release tags` ruleset from `add-repo-security` is active. Verify: `gh api repos/dmarcelino/tabby-tomux/rulesets` lists it with target `tag` and enforcement `active`.

  Done 2026-12-01: `Release tags` (id 28471410) listed with target `tag` and enforcement `active`.
- [x] 7.2 **[user]** Confirm that npm 2FA is on (npmjs.com → Account → Two-Factor Authentication). Verify: the user confirms.

  Done 2026-12-01: the user confirmed.
- [x] 7.3 *(after confirmation)* Create the `npm` environment, limited to `v*` tags, with no reviewers:
  ```sh
  gh api -X PUT repos/dmarcelino/tabby-tomux/environments/npm \
    -F 'deployment_branch_policy[protected_branches]=false' \
    -F 'deployment_branch_policy[custom_branch_policies]=true'
  gh api -X POST repos/dmarcelino/tabby-tomux/environments/npm/deployment-branch-policies \
    -f name='v*' -f type=tag
  ```
  Verify: `.../environments/npm/deployment-branch-policies` lists one policy, `v*` of type `tag`.

  Done 2026-12-01: the policy list shows one entry, `v*` of type `tag`.
- [x] 7.4 **[user]** Create the bootstrap token and store it:
  1. On npmjs.com, create a granular token named `tabby-tomux 0.1.0 bootstrap` with the shortest expiry.
  2. Turn on Bypass 2FA; choose Read and write on all packages and no organization access.
  3. In Claude Code, type `! gh secret set NPM_TOKEN --env npm` and paste the token at the prompt, never into the chat.

  Before this, check npm's current guidance if January 2027 has passed (design.md, Risks). Verify: `gh secret list --env npm` lists `NPM_TOKEN`.

  Done 2026-12-01: `gh secret list --env npm` listed `NPM_TOKEN`. January 2027 had not passed.
- [x] 7.5 *(after confirmation)* Tag the merge commit and push the tag: `git switch main && git pull --ff-only`, check that `git log -1` is the PR's merge, then `git tag v0.1.0 && git push origin v0.1.0`. Watch the Release run. Verify:
  - `verify`, `publish` and `github-release` pass;
  - `npm view tabby-tomux version` prints `0.1.0`;
  - `gh release view v0.1.0` shows generated notes.

  If a job fails, follow `doc/RELEASING.md` "When something fails" and report before retrying.

  Done 2026-12-01: tagged `ca8ae84` (the merge of #29, which came after #28) as `v0.1.0`. `verify`, `publish` and `github-release` passed. npm first showed a placeholder version `0.0.0-stage` ("Temporary package placeholder for staged publishing") while it processed the upload; about two minutes later `npm view tabby-tomux version` printed `0.1.0`. `gh release view v0.1.0` shows generated notes.
- [x] 7.6 As soon as `publish` has passed:
  - *(after confirmation)* run `gh secret delete NPM_TOKEN --env npm`;
  - **[user]** revoke the token on npmjs.com.

  Verify: `gh secret list --env npm` lists nothing, and the user confirms that the token is gone.

  Done 2026-12-01: the secret was deleted a couple of minutes after `publish` passed (a watch loop matched the wrong job name, so it was not immediate); `gh secret list --env npm` lists nothing. The user confirmed the token is revoked.
- [x] 7.7 Check provenance: `npm view tabby-tomux@0.1.0 dist.attestations` is not empty and points to `dmarcelino/tabby-tomux`, `.github/workflows/release.yml` and the tagged commit. Verify by its output.

  Done 2026-12-01: the provenance statement names `https://github.com/dmarcelino/tabby-tomux`, `.github/workflows/release.yml` at `refs/tags/v0.1.0` and commit `ca8ae845d9aee948e9c2441232578b1a891d4f30`.
- [x] 7.8 **[user]** Install from Tabby:
  1. Remove the linked development copy from `plugins/node_modules/tabby-tomux` (removing the link leaves the repo alone) and quit Tabby.
  2. Start Tabby, go to Settings → Plugins, search `tomux`, Install, and restart.
  3. Open the tomux profile; check that `log.txt` has `tomux plugin loaded v0.1.0` and that a tab works.
  4. Report the date, OS, Tabby version and how long it took until the plugin was listed.

  Verify: Claude records exactly what was reported in `doc/TESTING.md`, claiming nothing that wasn't checked, and opens a PR for it *(after confirmation)*.

  Done 2026-12-01: the user reported a successful install from Tabby's plugin manager on Windows 11 with Tabby 1.0.239; recorded in `doc/TESTING.md`. The time until the plugin was listed was not reported.

## Workflow follow-up

- Before tagging 0.1.1, at most 2 days ahead, **[user]**:
  - run `npm login`, then `npm trust github tabby-tomux --file release.yml --repo dmarcelino/tabby-tomux --env npm --allow-publish`;
  - set the package to "Require two-factor authentication and disallow tokens";
  - check that 0.1.1 publishes without a token and with provenance.
- Archive this change once groups 1–7 are done and the user agrees. This creates `openspec/specs/plugin-release/spec.md`.
