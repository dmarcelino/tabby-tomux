# Tasks

## 1. Listings

- [x] 1.1 Add tabby-browser-picker to the Tabby Plugins menu and the footer. Verify: the menu test in `site/site.spec.ts` expects the three entries, in order, on every page.
- [x] 1.2 Add it to "Make tomux even better" in `README.md` and `site/content/index.html`, and change the count from two to three. Verify: the landing page test finds the link.

## 2. Checks

- [x] 2.1 Run `npm run typecheck`, `npm test`, `npm run build`, `npm run check:package` and `npm run site`. Verify: all pass with no new warnings.
- [x] 2.2 Open the Tabby Plugins menu in a browser at 320 CSS pixels and at desktop width. Verify: the whole menu is on screen and the page does not scroll sideways.
