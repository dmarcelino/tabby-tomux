# Proposal

## Why

tomux has no web page of its own. Its public pages are the GitHub README (long reference material) and the npm listing. People looking for a remote terminal whose tabs survive a dropped connection, or for iTerm2's tmux integration on Windows or Linux, have nothing that answers them in a few lines, shows the demo and says how to install. The maintainer's other plugins already have sites at `tabby-drop-n-paste.dariomarcelino.com` and `tabby-bell-indicator.dariomarcelino.com`. This change gives tomux a matching one at `tabby-tomux.dariomarcelino.com`.

People choosing a remote terminal also compare it with what they already use, so the site has a page per common alternative. tomux's pitch is the outcome (a remote machine with local tabs), with tmux as the means, so the pages lead with that.

## What Changes

- **New static site in `site/`**, built by `npm run site` (a Node script with no dependencies) into `_site/`, adapted from tabby-drop-n-paste's:
  - `/`: the landing page. What tomux does, the demo GIF (`doc/demo.gif`), closing and restoring, install and setup, requirements, a Claude Code section, "Already use tmux?" with `doc/demo-tmux.gif`, the companion plugins tabby-drop-n-paste and tabby-bell-indicator, limitations, a FAQ, and links to the README.
  - `/compare/`: a hub with one table comparing all the alternatives, and links to each page.
  - Seven comparison pages: Windows Terminal, iTerm2's tmux integration, WezTerm, VS Code with tmux-integrated, tabby-tmux, Wave Terminal and Termius, each `/<tool>-vs-tabby-tomux/`. Each answers first, has a table, says when the other tool is the better choice, has a FAQ and links its claims to the other tool's own documentation.
  - `404.html`, `sitemap.xml`, `robots.txt`, a social image from a frame of the demo.
- **Header**: Home, a **Compare** menu (a `<details>` element, no JavaScript) with the hub and the seven pages, Source and npm.
- **Looks like dariomarcelino.com**, as the other plugin sites do: same stylesheet and header, light and dark mode, no JavaScript. Pages carry a title, description, canonical URL, Open Graph tags and JSON-LD (`SoftwareApplication` on `/`, `ItemList` on `/compare/`, `TechArticle` on comparison pages, `FAQPage` built from the same data as each visible FAQ).
- **Checks**: the build fails on a broken internal link or `#fragment`, or a duplicate `id`. `site/site.spec.ts` builds the site and checks it; it runs with `npm test`, so CI checks the site on every pull request.
- **Deploy**: a new `.github/workflows/pages.yml` builds and deploys to GitHub Pages on pushes to `main` that touch the site or the GIFs, and by hand.
- **Docs**: README links to the site; AGENTS.md lists `npm run site` and the site's rules; `doc/RELEASING.md` adds checking the site after each release, and the comparison facts every six months.

Out of scope: analytics, a blog, rendering the README into the site, changes to the plugin, the npm `homepage` field (it changes with the next release).

## Capabilities

### New Capabilities
- `project-website`: the plugin's public site: its pages, where their content comes from, how it looks, its checks, and when and where it is deployed.

### Modified Capabilities
None.

## Impact

- New `site/` (template, stylesheet, page data and bodies, build script, social image, spec), `.github/workflows/pages.yml`.
- `package.json`: a `site` script. `files` is unchanged, so the npm package is unchanged (`npm run check:package`).
- `vitest.config.mjs`, `tsconfig.spec.json`: include `site/`.
- `.gitignore`: `_site/`.
- `README.md`, `AGENTS.md`, `doc/RELEASING.md`.
- Outside the repo: a DNS record for `tabby-tomux.dariomarcelino.com`, GitHub Pages enabled (Actions, custom domain, HTTPS), and the repo's homepage URL.
- No new dependencies.
