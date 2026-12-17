# Proposal

## Why

tabby-browser-picker, a fourth Tabby plugin by the same author, is published and has its own site. The README and the website list the author's other plugins, but not this one.

## What Changes

- The header's Tabby Plugins menu and the footer link to tabby-browser-picker, `https://tabby-browser-picker.dariomarcelino.com/`, after tabby-bell-indicator.
- "Make tomux even better", in the README and on the landing page, lists it too and says three plugins instead of two.

Not in scope: the plugin itself. Nothing in `src/` changes.

## Capabilities

### New Capabilities
<!-- None. -->

### Modified Capabilities
- `project-website`: the landing page and the Tabby Plugins menu also link to tabby-browser-picker.

## Impact

- **Repo files:** `README.md`, `site/pages.mjs`, `site/template.html`, `site/content/index.html`, `site/site.spec.ts`.
- **Deployed site:** deploys when this reaches `main`.
- **Dependencies:** none added.
