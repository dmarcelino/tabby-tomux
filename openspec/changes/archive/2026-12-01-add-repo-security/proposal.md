# Proposal

## Why

tomux is about to be published to npm (`add-npm-release-pipeline`), but most of GitHub's free security features are off for the repo. Checked on 2026-11-30:
- Dependabot alerts and security updates are off.
- Private vulnerability reporting is off.
- CodeQL is not set up.
- There is no `SECURITY.md`.

Secret scanning and push protection are already on. The `main` ruleset exists but is disabled, so nothing stops a change from reaching `main` while CI is red. No rule protects release tags either: once 0.1.0 is published, its `v0.1.0` tag could be moved to another commit or deleted. Nothing updates dependencies, and `npm audit` reports 19 issues (4 low, 12 moderate, 3 high), all in dev dependencies.

A plain Dependabot npm entry is not safe for tomux:
- Angular, RxJS and the Tabby packages must match the Tabby release tomux targets.
- `@ngtools/webpack` and TypeScript are tied to Angular 15.
- `@xterm/headless` is what the tests use to emulate Tabby's terminal, so its major version has to follow Tabby's `@xterm/xterm`.

tabby-bell-indicator made the same changes in its `add-repo-security`. This change brings them over, adjusted for tomux's toolchain and attack surface.

## What Changes

- **Repository settings:**
  - turn on Dependabot alerts and Dependabot security updates;
  - turn on private vulnerability reporting;
  - turn on CodeQL default setup (GitHub Actions and JavaScript/TypeScript);
  - leave secret scanning and push protection on, as they already are.
- **Rulesets:**
  - The existing `main` ruleset is turned on. It keeps its rules (no deletion, no force-push), adds an admin bypass, and requires `Check (ubuntu-latest)`, `Check (macos-latest)` and `Check (windows-latest)` from GitHub Actions to pass.
  - A new `Release tags` ruleset blocks updating and deleting `refs/tags/v*`, with an admin bypass. Creating tags stays allowed.
- **New `.github/dependabot.yml`:**
  - `github-actions`: weekly, 7-day cooldown, one group.
  - `npm`: monthly, 7-day cooldown.
    - It ignores the packages Tabby provides (`@angular/*`, `@ng-bootstrap/*`, `rxjs`, `tabby-*`) and `@ngtools/webpack`.
    - It keeps TypeScript on 4.9, `@types/node` on major 20 and `@xterm/headless` on major 6.
    - Build tooling goes into one grouped PR and test tooling into another.
- **New `SECURITY.md`:** how to report a vulnerability privately, which versions are supported, and what is in scope for a plugin that runs commands on remote hosts through tmux.

Not in scope:
- triaging or fixing the existing `npm audit` findings;
- upgrading Angular, Tabby or vitest;
- any change to the plugin's code or bundle;
- the `npm` environment and the release workflows (`add-npm-release-pipeline`).

## Capabilities

### New Capabilities
- `repository-security`: how security problems are reported privately, how dependencies are kept up to date without breaking compatibility with Tabby, and what protects `main` and release tags.

### Modified Capabilities
<!-- None. plugin-release (added by add-npm-release-pipeline) is unchanged: this change makes its CI checks required and protects its tags. -->

## Impact

- **Repo files:** new `.github/dependabot.yml` and `SECURITY.md`.
- **GitHub settings**, changed with `gh api` after the maintainer confirms each one:
  - security and analysis settings;
  - private vulnerability reporting;
  - CodeQL default setup;
  - ruleset 27990934 (`main`);
  - the new `Release tags` ruleset.

  They aren't in the diff, so the PR description lists them.
- **Order:**
  - The required-checks rule needs `ci.yml` from `add-npm-release-pipeline` to have run on `main`.
  - The `Release tags` ruleset must be active before `v0.1.0` is pushed.
- **Maintainer workflow:** pushing straight to `main` still works for admins, but GitHub records it as a ruleset bypass. Dependabot opens a few PRs a month.
- **Runtime:** none.
