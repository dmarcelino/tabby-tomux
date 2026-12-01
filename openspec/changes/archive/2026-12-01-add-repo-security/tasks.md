# Tasks

Steps marked *(after confirmation)* change GitHub settings: Claude shows the exact `gh api` call and waits for a yes. Precondition for the whole change: `add-npm-release-pipeline` is merged and `ci.yml` has run on `main`.

## 1. Repository settings

- [x] 1.1 *(after confirmation)* Turn on Dependabot alerts (`PUT vulnerability-alerts`), Dependabot security updates (`PUT automated-security-fixes`) and private vulnerability reporting (`PUT private-vulnerability-reporting`). Verify:
  - `GET vulnerability-alerts` returns 204;
  - `automated-security-fixes` and `private-vulnerability-reporting` report `enabled: true`.

  Done 2026-12-01: `GET vulnerability-alerts` returned 204; `automated-security-fixes` reports `enabled: true, paused: false`; `private-vulnerability-reporting` reports `enabled: true`.
- [x] 1.2 *(after confirmation)* Turn on CodeQL default setup with `state=configured`, `query_suite=default` and the languages `actions` and `javascript-typescript` (design D5). Verify:
  - `code-scanning/default-setup` reports `configured` with both languages;
  - the first CodeQL run completes.

  Done 2026-12-01: `code-scanning/default-setup` reports `configured`, query suite `default`, languages `actions` and `javascript-typescript` (the API also lists `javascript` and `typescript`). The first run, "CodeQL Setup", succeeded.
- [x] 1.3 Check that secret scanning and push protection are still on. Verify: the repo's `security_and_analysis` shows both `enabled`.
- [x] 1.4 *(after confirmation)* Update ruleset 27990934 (`main`) as in design D3. Verify:
  - `rules/branches/main` lists `deletion`, `non_fast_forward` and `required_status_checks`, with the three `Check (...)` contexts;
  - `gh api repos/dmarcelino/tabby-tomux/rulesets/27990934` shows enforcement `active` and the admin bypass.

  Done 2026-12-01, after `ci.yml` passed on `main` at the merge of #28: `rules/branches/main` lists `deletion`, `non_fast_forward` and `required_status_checks` with the three `Check (...)` contexts; the ruleset shows enforcement `active` and the admin bypass.
- [x] 1.5 *(after confirmation)* Create the `Release tags` ruleset as in design D4. Verify: `gh api repos/dmarcelino/tabby-tomux/rulesets` lists `Release tags` with target `tag` and enforcement `active`, and its conditions include `refs/tags/v*`.

  Done 2026-12-01: ruleset `Release tags` (id 28471410), target `tag`, enforcement `active`, include `refs/tags/v*`, rules `update` and `deletion`, admin bypass.

## 2. Repository files

- [x] 2.1 Add `.github/dependabot.yml` with the SPDX header `GPL-3.0-only` (design D1, D2):
  - `github-actions`: weekly, 7-day cooldown, one group;
  - `npm`: monthly, 7-day cooldown, the ignore list, and the groups `build-tooling` and `test-tooling`.

  Each ignore entry carries a one-line comment saying why. Verify:
  - `zizmor .github/` reports no new findings;
  - the file validates against GitHub's dependabot.yml schema, or, if the validator can't be run, its keys are checked by hand against GitHub's docs and that is stated in this task.

  Done: `zizmor .github/` (1.33.1, offline) reported no findings. No schema validator was installed, so it wasn't run. Instead the file was parsed as YAML and its keys (`cooldown.default-days`, `ignore` `dependency-name`/`update-types`, `groups` `patterns`, `schedule.interval`, `directory: /`) were checked by hand against GitHub's dependabot.yml options reference. Every group pattern was matched against the devDependencies in `package.json`.
- [x] 2.2 Add `SECURITY.md` (design D6): supported versions, private reporting with links to the Security tab and the advisory form, tomux-specific scope, and what to expect. Verify:
  - it has no email address, hostname or personal details;
  - the links point to `dmarcelino/tabby-tomux`.
- [x] 2.3 Run `npm run typecheck`, `npm test`, `npm run build` and `npm run check:package`. Verify: all pass with no new warnings. This change touches no code, so this only confirms nothing regressed.

  Done 2026-11-30, after the release pipeline's local work landed in the same worktree: typecheck passes, 567 tests pass, the build compiles with no warnings, and `check:package` lists exactly 5 files. `zizmor --offline .github/` reports no findings, now covering `ci.yml` and `release.yml` as well.

## 3. Integration

- [x] 3.1 Run `openspec validate add-repo-security --strict`. Verify: it passes.
- [x] 3.2 *(after confirmation)* Commit with a Conventional Commits message (for example `chore: add dependabot updates and a security policy`), push and open the PR, listing the settings changed in group 1 in its description. Verify:
  - the three `Check (...)` jobs show as Required and pass;
  - CodeQL runs on the PR.

  Done 2026-12-01: PR #29. `gh pr checks 29 --required` lists the three `Check (...)` jobs, all passing, and CodeQL ran on the PR (`Analyze (actions)`, `Analyze (javascript-typescript)`), passing.
- [x] 3.3 After merge, check Insights → Dependency graph → Dependabot. Verify: both ecosystems are listed without config errors, and the Security tab shows the policy from `SECURITY.md`.

  Done 2026-12-01, checked through the API rather than the web UI: the first scheduled Dependabot runs for `npm_and_yarn` and `github_actions` both succeeded, and opened grouped PRs #32 (build-tooling) and #33 (test-tooling). GraphQL reports `isSecurityPolicyEnabled: true` with the policy at the Security tab's `security/policy` page.
  Found on the way: security updates were turned on (task 1.1) before `dependabot.yml` reached `main`, so a security run without the ignore list opened #30 (`@angular/common` 15 → 20). It was closed with `@dependabot ignore this dependency`.

## Workflow follow-up

- Triage the Dependabot alerts in a separate pass. Dismiss host-pinned ones as dev-only.
- Archive this change once merged and the user agrees. This creates `openspec/specs/repository-security/spec.md`.
