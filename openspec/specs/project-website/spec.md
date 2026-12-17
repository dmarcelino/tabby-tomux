# project-website Specification

## Purpose
Defines the project website at `tabby-tomux.dariomarcelino.com`: its pages, how its content stays faithful to the README and to other tools' documentation, and how it is built, checked and deployed.

## Requirements

### Requirement: Site has a landing page, a comparison hub and comparison pages
The site SHALL have a landing page at `/`, a comparison hub at `/compare/`, one comparison page for each of Windows Terminal, iTerm2's tmux integration, WezTerm, VS Code with tmux-integrated, tabby-tmux, Wave Terminal and Termius at `/<tool>-vs-tabby-tomux/`, and a 404 page. Each page SHALL have exactly one `h1`, its own `<title>` and meta description, and a canonical URL under `https://tabby-tomux.dariomarcelino.com/`.

#### Scenario: Visitor opens the landing page
- **WHEN** a visitor opens `/`
- **THEN** the page says what tomux does, shows the demo GIF with its alt text, links to the install steps before the GIF, and has a Claude Code section and links to tabby-drop-n-paste, tabby-bell-indicator and tabby-browser-picker

#### Scenario: Visitor follows the install steps
- **WHEN** a visitor reads the install steps
- **THEN** they are told to search Tabby's plugin list for `tabby-tomux`, and that Tabby lists it as `tomux`, as the README says

#### Scenario: Visitor arrives on a comparison page
- **WHEN** a visitor opens a comparison page
- **THEN** the paragraph right after the `h1` answers how the two compare, a short answer and a table follow, and the page links to the install steps on `/`, to `/compare/`, and to the other tool's own documentation

### Requirement: Header has a Compare menu and a Tabby Plugins menu
Every page's header SHALL link to `/`, and SHALL have two menus that work without JavaScript: a Compare menu linking to `/compare/` and every comparison page, and a Tabby Plugins menu linking to the sites of tabby-drop-n-paste, tabby-bell-indicator and tabby-browser-picker. The menus SHALL share one `name`, so that browsers supporting it keep only one open. The header SHALL mark the current page. An open menu SHALL stay within the screen at any width from 320 CSS pixels.

#### Scenario: Visitor on a comparison page
- **WHEN** a visitor opens a comparison page
- **THEN** the Compare menu is marked as current, and its entry for that page has `aria-current="page"`

#### Scenario: Visitor opens the Tabby Plugins menu on a phone
- **WHEN** a visitor on a screen 320 CSS pixels wide opens the Tabby Plugins menu
- **THEN** it lists tabby-drop-n-paste, tabby-bell-indicator and tabby-browser-picker, linking to their sites, and the whole menu is on screen

### Requirement: Site content matches the plugin
The site's statements about tomux's behaviour, requirements and limits SHALL match `README.md`, and SHALL NOT state its version or the versions it was tested against. A change that alters user-visible behaviour SHALL update the site in the same change. The demo GIFs SHALL be copied from `doc/` at build time and not stored a second time in the repo.

#### Scenario: Demo GIFs
- **WHEN** the site is built
- **THEN** `_site/demo.gif` and `_site/demo-tmux.gif` are copies of `doc/demo.gif` and `doc/demo-tmux.gif`

### Requirement: Comparison claims are sourced
Each statement about another tool on a comparison page SHALL be supported by that tool's documentation, linked from the page. Where the documentation doesn't say something, the page SHALL say so rather than guess. Each comparison page SHALL say when the other tool is the better choice.

#### Scenario: A fact the other tool's docs don't state
- **WHEN** a comparison table needs a fact the other tool's documentation doesn't state
- **THEN** the cell says "Not stated" or the row is left out

### Requirement: Site looks like dariomarcelino.com
The site SHALL use the layout, fonts, colours, column width and header style of dariomarcelino.com, SHALL follow the visitor's light or dark system setting, and SHALL NOT run JavaScript. JSON-LD blocks are data, not scripts, and are allowed.

#### Scenario: Phone-width screen
- **WHEN** a page is opened on a screen 360 CSS pixels wide
- **THEN** the page does not scroll sideways; only code blocks and tables may

### Requirement: Structured data matches visible content
The landing page SHALL carry `SoftwareApplication` JSON-LD, the hub an `ItemList` of the comparison pages, and each comparison page a `TechArticle`. Each page with a FAQ SHALL carry `FAQPage` JSON-LD generated from the same data as the visible FAQ.

#### Scenario: FAQ data
- **WHEN** a page with a FAQ is built
- **THEN** its `FAQPage` JSON-LD lists the same questions, in the same order, as the page's visible FAQ headings

### Requirement: Build fails on a broken link
The site build SHALL fail, with a message naming the page and the link, if a page links to a file or a `#fragment` the built site doesn't have, or uses an `id` twice, and SHALL then leave no partial site behind.

#### Scenario: Page links to a missing page
- **WHEN** a page links to `/missing/`
- **THEN** the build exits with an error naming that page and `/missing/`, and the output folder does not exist

### Requirement: Site is listed for search engines
The build SHALL write a `sitemap.xml` listing the canonical URL of every page except the 404 page, and a `robots.txt` that allows crawling and names the sitemap.

#### Scenario: Sitemap
- **WHEN** the site is built
- **THEN** `sitemap.xml` lists `/`, `/compare/` and the seven comparison pages, and nothing else

### Requirement: Site is served at its own domain over HTTPS
The site SHALL be served at `https://tabby-tomux.dariomarcelino.com/` with HTTPS enforced.

#### Scenario: Plain HTTP request
- **WHEN** a visitor opens `http://tabby-tomux.dariomarcelino.com/`
- **THEN** they are redirected to the `https://` address and the page loads

### Requirement: Site is deployed from main
A push to `main` that changes the site, a demo GIF or the Pages workflow SHALL build and deploy the site. The maintainer SHALL be able to deploy by hand. Pull requests SHALL NOT deploy the site, and their CI checks SHALL build and test it on Linux, macOS and Windows.

#### Scenario: Pull request breaks a link
- **WHEN** a pull request makes a page link to a file the site doesn't have
- **THEN** the CI check on that pull request fails on each operating system, and nothing is deployed
