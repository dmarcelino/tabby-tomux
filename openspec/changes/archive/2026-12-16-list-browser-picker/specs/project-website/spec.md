## MODIFIED Requirements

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
