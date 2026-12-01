# Design

Written as the site was built (2026-12-01), to record the decisions as they were made. See `proposal.md` for why and what, and `specs/project-website/spec.md` for the requirements.

## Context

- The repo had no site. CI (`ci.yml`) runs `npm test` on Linux, macOS and Windows for every pull request.
- tabby-drop-n-paste has a site built by a small Node script, styled like dariomarcelino.com, deployed by its own `pages.yml`. Same author, so its files can be reused under GPL-3.0.
- `doc/demo.gif` and `doc/demo-tmux.gif` are in the repo for the README. `scripts/demo/record.mjs` sets the pitch: "Your server. Local tabs."; tmux appears only as "powered by tmux".

## Goals / Non-Goals

**Goals:**
- Nothing to install to build the site, one copy of each asset, and each FAQ written once.
- A build that fails, in CI, on anything that would ship a broken page.
- Comparison pages a reader can trust: every claim about another tool is linked to that tool's documentation, and each page says when the other tool is the better choice.

**Non-Goals:**
- A theme of its own, a generator, previews of pull requests, analytics.

## Decisions

### D1. Reuse tabby-drop-n-paste's site build
`site/build.mjs`, `site/template.html` and `site/style.css` are tabby-drop-n-paste's, relicensed by the same author to GPL-3.0, with a header saying where they come from. Page data is in `site/pages.mjs`, bodies in `site/content/`. The build copies both GIFs from `doc/`.

*Alternative:* a static site generator. It adds a toolchain for ten hand-written pages.

### D2. A Compare menu with `<details>`
A `NAV` item can have `children`; the build renders it as `<details class="nav-menu">` with a `<summary>` and a list. It opens with a click, a tap or the keyboard, and needs no JavaScript, so the site keeps its "no scripts" rule. The summary is underlined on any page in the menu, and the current entry is marked with `aria-current="page"`. The cost: an open menu doesn't close when you click elsewhere, only when you click its summary again or leave the page.

*Alternatives:* a `:hover`/`:focus-within` CSS menu (doesn't work on touch screens), or JavaScript (breaks the site's no-scripts rule).

### D3. URLs: `/<tool>-vs-tabby-tomux/` and a `/compare/` hub
Comparison URLs name both products the way comparison searches are phrased ("iTerm2 tmux integration vs …"). Words in a URL are a minor search signal at best; the main reason is that the URL tells a reader, and an answer engine, what the page is. The hub gives the menu an "All comparisons" entry and puts the overall answer in one table.

### D4. Comparison facts are sourced, dated and fair
Facts about other tools come from their own documentation, read in December 2026, and each page links the pages it used. Where the docs don't say something (for example, whether Termius keeps programs running across a reconnect), the page says "not stated" instead of guessing. Each page has a "Choose X if" section, and tomux's lack of split panes appears on every page where the other tool has them. The site doesn't mention tomux's version or the versions it was tested against. `doc/RELEASING.md` asks for a recheck at least every six months.

### D5. The pitch leads with the outcome
Titles, headings and ledes talk about remote terminals as local tabs that survive disconnects. tmux appears where the reader is already looking for it (iTerm2, tabby-tmux, tmux-integrated, "Already use tmux?").

### D6. The site's tests run in vitest
The repo's tests are vitest specs, so the site's spec is `site/site.spec.ts`, added to vitest's `include` and to `tsconfig.spec.json`. It builds the site into a temporary folder, as tabby-drop-n-paste's test does, and checks key facts on the landing page against the README.

### D7. Deployed by GitHub Actions
`pages.yml` is tabby-drop-n-paste's, with this repo's paths: it builds on pushes to `main` that touch `site/`, either GIF or the workflow (or by hand), and deploys with `actions/deploy-pages`. Actions are pinned to the same SHAs as `ci.yml`; `permissions: {}` at the top; one `pages` concurrency group that doesn't cancel. The custom domain is set in the repo's Pages settings, so there is no `CNAME` file.

## Risks / Trade-offs

- [Facts about other tools go out of date] → Each page dates its sources ("as read in December 2026" on the hub), and `doc/RELEASING.md` asks for a recheck at least every six months.
- [Facts about tomux drift from the README] → AGENTS.md makes the site part of any change to user-visible behaviour, and the spec checks key facts against the README.
- [The open menu doesn't close on an outside click] → Accepted for no JavaScript (D2).
- [The site isn't reachable until DNS points at GitHub Pages] → Task 2.2, outside the repo.
