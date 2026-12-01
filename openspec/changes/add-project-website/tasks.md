# Tasks

Steps marked *(after confirmation)* change things outside the repo: Claude shows the exact command and waits for a yes, unless the user has already given permission for that step in the conversation.

## 1. Site

- [x] 1.1 Add `site/template.html`, `site/style.css` and `site/build.mjs`, adapted from tabby-drop-n-paste's, with GPL-3.0 headers naming their origin. The build copies both GIFs from `doc/` and renders the Compare menu as `<details>` (design D2).
- [x] 1.2 Add `site/pages.mjs` and the bodies in `site/content/`: landing page, `/compare/` hub, seven comparison pages and the 404 page. Base every statement about tomux on `README.md`; link every statement about another tool to its documentation (design D4). Add `site/og-image.png` from a frame of `doc/demo.gif`.
- [x] 1.3 Add the `site` script to `package.json` and `_site/` to `.gitignore`.
- [x] 1.4 Add `site/site.spec.ts`, one test per requirement of the `project-website` spec that can be checked on the built files, and include `site/` in `vitest.config.mjs` and `tsconfig.spec.json`.

## 2. Deploy

- [x] 2.1 Add `.github/workflows/pages.yml` (design D7).
- [x] 2.2 Outside the repo: a DNS record `tabby-tomux` CNAME `dmarcelino.github.io` for `dariomarcelino.com` (the maintainer). *(after confirmation)* Enable Pages with GitHub Actions as the source and the custom domain.

  2026-12-01: Pages enabled with build type `workflow` and the custom domain `tabby-tomux.dariomarcelino.com` (the API reports the domain as verified for the account). The CNAME `tabby-tomux` → `dmarcelino.github.io` was then added through Porkbun's API (TTL 600), next to the matching records of the other plugin sites; Porkbun's nameserver answers it.
- [ ] 2.3 *(after confirmation)* After the first deploy: enforce HTTPS, check the HTTP redirect, and set the repo's homepage URL to the site.

## 3. Docs

- [x] 3.1 README: link to the site near the top. AGENTS.md: `npm run site`, the site's place among the docs that must match user-visible behaviour, and the rule for comparison claims. `doc/RELEASING.md`: check the site after each release, and the comparison facts at least every six months.
- [x] 3.2 `npm run typecheck`, `npm test`, `npm run build` and `npm run check:package` pass, and the package is unchanged.

## 4. Manual checks

- [x] 4.1 Open the built site in a browser at desktop and 360px width, light and dark: layout, navigation and the Compare menu, links, GIFs, no sideways scroll. Record what was checked here.

## Manual check notes

- 2026-12-01, task 4.1: built with `npm run site`, served with `python3 -m http.server`, and screenshotted in headless Chrome: the landing page, `/compare/` and the iTerm2 page at 1280px in light mode, `/compare/` at 1280px in dark mode, and the landing page, `/compare/`, the iTerm2 and Termius pages at 360px (in a 360px iframe, because headless Chrome won't make a window that narrow). The Compare menu was checked open (rendered with `open` set) at 1280px in light mode and at 360px in dark mode: it fits the screen and marks the current page. The `/compare/` table scrolls sideways inside its box at 360px; the page itself doesn't. Measured in a 360px iframe with the Compare menu open: every page's `scrollWidth` is 360, and the open menu spans 21–273px. External links: every one answered 200, except npmjs.com, which answers 403 to scripted requests. Not checked: a real phone, keyboard-only navigation, a screen reader.
