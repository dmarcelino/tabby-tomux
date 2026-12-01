# repository-security Specification

## Purpose
Defines how security problems in the plugin are reported, how its dependencies are kept up to date without breaking compatibility with the Tabby host, and what protects `main` and the release tags.

## Requirements

### Requirement: Private vulnerability reporting
The repository SHALL accept vulnerability reports privately through GitHub. A `SECURITY.md` at the repository root SHALL explain how to file one, SHALL ask reporters not to open public issues, and SHALL say which versions are supported and what is in scope.

#### Scenario: Reporter finds the private channel
- **WHEN** someone opens the repository's Security tab or reads `SECURITY.md`
- **THEN** they can file a private report with "Report a vulnerability", without opening a public issue

### Requirement: Host-provided packages are not bumped automatically
Automated dependency updates SHALL NOT propose new versions of packages that Tabby provides at runtime (`@angular/*`, `@ng-bootstrap/*`, `rxjs`, `tabby-*`) or of `@ngtools/webpack`. They SHALL NOT move TypeScript past the 4.9 line that Angular 15 supports, `@types/node` past major version 20, or `@xterm/headless` past major version 6.

#### Scenario: New Angular release
- **WHEN** a newer `@angular/core` or `@ngtools/webpack` is published
- **THEN** no automated update pull request bumps it

#### Scenario: New TypeScript minor release
- **WHEN** TypeScript 5.x or 4.10+ is published
- **THEN** no automated update pull request moves `typescript` off 4.9

#### Scenario: New xterm major release
- **WHEN** `@xterm/headless` 7.0.0 is published
- **THEN** no automated update pull request moves it off major version 6

### Requirement: Routine dependency updates
Other npm dev dependencies SHALL get automated update pull requests at most monthly, and GitHub Actions at most weekly. A release SHALL be at least 7 days old before it is proposed. Build tooling SHALL be grouped into one pull request and test tooling into another.

#### Scenario: Several build tools have updates
- **WHEN** `webpack` and `sass-loader` both have releases older than 7 days
- **THEN** one pull request updates both

#### Scenario: Pinned action has an update
- **WHEN** a newer version of an action used by a workflow has been out for 7 days
- **THEN** a pull request updates its pinned commit SHA and version comment

### Requirement: Known vulnerabilities are surfaced
The repository SHALL raise alerts for dependencies with known vulnerabilities and SHALL open security update pull requests where a fix is available. It SHALL run code scanning on its source and its GitHub Actions workflows, and SHALL block pushes that contain known secret formats.

#### Scenario: Vulnerable dev dependency
- **WHEN** an advisory is published for a dependency in `package-lock.json`
- **THEN** a Dependabot alert appears on the repository's Security tab

#### Scenario: Secret in a push
- **WHEN** someone pushes a commit that contains a recognised token format
- **THEN** GitHub rejects the push unless the pusher explicitly bypasses push protection

### Requirement: Changes reach main only with green CI
A change SHALL NOT be merged into `main` unless all three CI checks (Linux, macOS, Windows) have passed on it. `main` SHALL NOT be deleted or force-pushed. Repository admins MAY bypass these rules; GitHub records each bypass.

#### Scenario: Failing check on a pull request
- **WHEN** a pull request's Windows CI check fails
- **THEN** GitHub does not allow it to be merged without an admin bypass

### Requirement: Release tags cannot be moved
Once created, a tag matching `v*` SHALL NOT be updated to point to another commit or be deleted. Creating new tags SHALL stay allowed. Repository admins MAY bypass the rule; GitHub records each bypass.

#### Scenario: Moving a published tag
- **WHEN** someone force-pushes `v0.1.0` to a different commit, or deletes it, without an admin bypass
- **THEN** GitHub rejects the push

#### Scenario: Creating a new release tag
- **WHEN** the maintainer pushes a new tag `v0.1.1`
- **THEN** GitHub accepts it
