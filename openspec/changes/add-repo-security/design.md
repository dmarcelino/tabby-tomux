# Design

## Context

See proposal.md for the motivation and the current settings.

- **What ships:** the bundle holds only tomux's own code. Angular, RxJS, the Tabby packages and Node built-ins are external, and `add-npm-release-pipeline` makes the build fail if an npm package gets bundled. So all of today's `npm audit` findings are in dev dependencies.
- **Dev dependencies, by role:**
  - pinned to the Tabby release: `@angular/*`, `@ng-bootstrap/ng-bootstrap`, `rxjs`, `tabby-*`;
  - Angular's build toolchain: `@ngtools/webpack` 15, and `typescript` ~4.9.5, since both `@angular/compiler-cli` and `@ngtools/webpack` 15 require `>=4.8.2 <5.0`;
  - build tooling: `webpack`, `webpack-cli`, `babel-loader`, `css-loader`, `sass`, `sass-loader`, `style-loader`, `svg-inline-loader`, `to-string-loader`, `@types/node`;
  - tests: `vitest`, and `@xterm/headless` 6, used by two specs to emulate the terminal. Tabby 1.0.231's `tabby-terminal` depends on `@xterm/xterm` ^6.
- **The `main` ruleset** (id 27990934) targets `~DEFAULT_BRANCH`. It has the rules `deletion` and `non_fast_forward`, no bypass actors, and enforcement `disabled`.
- **Reference:** tabby-bell-indicator's archived `add-repo-security` (2026-11-30) and drop-n-paste's `dependabot.yml`.

## Goals / Non-Goals

**Goals:**
- Turn on GitHub's free security features with little ongoing noise.
- Make Dependabot PRs safe to merge on green CI, without checking upstream Tabby each time.
- Protect release tags before the first release is tagged.

**Non-Goals:**
- Triaging the existing alerts.
- Keeping settings reproducible from code. Settings are recorded in this change and in the PR description, as for the release pipeline.

## Decisions

### D1. Ignore by name for host packages, by update type for the toolchain

`ignore` entries:
- **By name, all versions:** `@angular/*`, `@ng-bootstrap/*`, `rxjs`, `tabby-*` and `@ngtools/webpack`. A bump of any of these follows a Tabby upgrade and is done by hand. `@ngtools/webpack` doesn't match `@angular/*`, so it gets its own entry.
- **`typescript`:** minor and major updates ignored. Angular 15 needs `<5.0`, so only 4.9 patches come through.
- **`@types/node` and `@xterm/headless`:** major updates ignored.

*Alternative:* version caps per package. Rejected because each cap has to be edited whenever Tabby moves.

### D2. Two npm groups, plus the Actions group

- **`build-tooling`:** `webpack*`, `*-loader`, `sass`, `typescript`, `@types/node`. All checked by `npm run build` and typecheck.
- **`test-tooling`:** `vitest` and `@xterm/headless`. Checked by `npm test`.
- **`github-actions`:** every action, weekly. Each workflow pins its actions to a commit SHA with the version in a comment, and Dependabot updates both.

All three use a 7-day cooldown. npm runs monthly. Security updates aren't held to the schedule.

### D3. Turn on the existing `main` ruleset rather than creating a new one

`PUT /rulesets/27990934` with:
- enforcement `active`;
- the existing `deletion` and `non_fast_forward` rules;
- a new `required_status_checks` rule with `Check (ubuntu-latest)`, `Check (macos-latest)` and `Check (windows-latest)`, bound to GitHub Actions (integration id 15368), with `strict_required_status_checks_policy: false`;
- bypass actor: the repository admin role (`RepositoryRole`, id 5, `always`).

Non-strict, so Dependabot PRs don't need a rebase each time `main` moves. The admin bypass is kept, as in bell-indicator, so small doc commits can still go straight to `main`.

The required contexts only exist once `ci.yml` has run, so this step comes after `add-npm-release-pipeline` is merged.

### D4. `Release tags` ruleset copied from the references

- target `tag`, include `refs/tags/v*`;
- rules `update` (with `update_allows_fetch_and_merge: false`) and `deletion`;
- admin role bypass.

This uses the same JSON as drop-n-paste's `docs/RELEASING.md`, which `doc/RELEASING.md` in tomux will repeat.

### D5. CodeQL default setup

`PATCH code-scanning/default-setup` with `state: configured`, `query_suite: default` and the languages `actions` and `javascript-typescript`. It needs no workflow file, and the `actions` language audits the release workflow that publishes to npm.

### D6. A `SECURITY.md` aimed at tomux's attack surface

The structure follows bell-indicator (supported versions, reporting, scope, what to expect). The scope names what is particular to tomux:
- tmux commands built from profile settings, session names or window names, which could be injected into the control channel;
- keystrokes sent with `send-keys`, and how they are encoded;
- output and window titles from the host, parsed from control mode and shown in tab titles;
- tab recovery attaching to the wrong host, session or window.

Problems in Tabby's SSH, in tmux itself, or in the packages Tabby provides are reported to those projects. The file has no SPDX header, like the repo's other Markdown files.

## Risks / Trade-offs

- **[Risk] Turning on alerts shows about 19 dev-only alerts**, many in packages pinned to Tabby.
  → Leave them for a separate triage pass. Ignoring host packages in Dependabot doesn't hide their alerts.
- **[Risk] Required checks block merges** when CI breaks for reasons outside the PR.
  → The admin bypass stays.
- **[Risk] A grouped build-tooling bump** (for example a new `sass-loader` major that needs a newer webpack) fails CI.
  → CI catches it on the PR. Split or ignore that one package in the PR.
- **[Trade-off] A security fix for a host package waits for Tabby.** This is intended: tomux must use the versions Tabby ships.

## Migration Plan

1. After `add-npm-release-pipeline` is merged and `ci.yml` has run on `main`, apply the settings (tasks group 1). The `Release tags` ruleset has to come before `v0.1.0` is tagged.
2. Open the PR with `dependabot.yml` and `SECURITY.md`. Its CI checks show as required.
3. Rollback: set the rulesets to `disabled`, set the CodeQL default setup to `not-configured`, and delete `dependabot.yml`. None of these affect published versions.
