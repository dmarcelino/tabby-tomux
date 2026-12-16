// SPDX-License-Identifier: GPL-3.0-only
// The site's pages: where each one's body lives, its metadata and its FAQ.
// Every statement about tomux must match README.md (see AGENTS.md). Statements about other
// tools come from their own documentation, linked on the page that makes them.

export const ORIGIN = 'https://tabby-tomux.dariomarcelino.com'
export const REPO = 'https://github.com/dmarcelino/tabby-tomux'
export const NPM = 'https://www.npmjs.com/package/tabby-tomux'

/** The comparison pages, in the order of the Compare menu. `page` is the page id. */
export const COMPARISONS = [
    { label: 'Windows Terminal', href: '/windows-terminal-vs-tabby-tomux/', page: 'vs-windows-terminal' },
    { label: 'iTerm2 tmux integration', href: '/iterm2-tmux-integration-vs-tabby-tomux/', page: 'vs-iterm2' },
    { label: 'WezTerm', href: '/wezterm-vs-tabby-tomux/', page: 'vs-wezterm' },
    { label: 'VS Code + tmux-integrated', href: '/vscode-tmux-integrated-vs-tabby-tomux/', page: 'vs-vscode' },
    { label: 'tabby-tmux', href: '/tabby-tmux-vs-tabby-tomux/', page: 'vs-tabby-tmux' },
    { label: 'Wave Terminal', href: '/wave-terminal-vs-tabby-tomux/', page: 'vs-wave' },
    { label: 'Termius', href: '/termius-vs-tabby-tomux/', page: 'vs-termius' },
]

/** Links in the header, in order. `page` marks the entry for a page of this site; `children` makes a menu. */
export const NAV = [
    { label: 'Home', href: '/', page: 'home' },
    {
        label: 'Compare',
        children: [
            { label: 'All comparisons', href: '/compare/', page: 'compare' },
            ...COMPARISONS,
        ],
    },
    {
        label: 'Tabby Plugins',
        children: [
            { label: 'tabby-drop-n-paste', href: 'https://tabby-drop-n-paste.dariomarcelino.com/' },
            { label: 'tabby-bell-indicator', href: 'https://tabby-bell-indicator.dariomarcelino.com/' },
            { label: 'tabby-browser-picker', href: 'https://tabby-browser-picker.dariomarcelino.com/' },
        ],
    },
    { label: 'Source', href: REPO },
    { label: 'npm', href: NPM },
]

const author = { '@type': 'Person', name: 'Dário Marcelino', url: 'https://dariomarcelino.com/' }

/** JSON-LD for a comparison page. */
const comparison = (path, headline, about) => ({
    '@type': 'TechArticle',
    headline,
    url: `${ORIGIN}${path}`,
    author,
    about,
})

/**
 * Each page: `id` (matches NAV `page`), `path` (URL path), `out` (file in the output folder),
 * `content` (body in site/content/), `title`, `description`, `faq` (rendered where the body
 * has `{{faq}}`, and as FAQPage JSON-LD), `jsonLd` (other JSON-LD objects), `inSitemap`.
 * FAQ answers are HTML; the JSON-LD gets their text.
 */
export const PAGES = [
    {
        id: 'home',
        path: '/',
        out: 'index.html',
        content: 'index.html',
        title: 'tomux for Tabby: remote terminals as local tabs that survive disconnects',
        description: 'Free Tabby plugin: pick a server and its terminals open as ordinary Tabby tabs. Lose the connection or quit Tabby, and they come back where you left them.',
        inSitemap: true,
        jsonLd: [{
            '@type': 'SoftwareApplication',
            name: 'tomux',
            alternateName: 'tabby-tomux',
            description: 'A plugin for the Tabby terminal that shows the terminals of a remote machine as ordinary Tabby tabs. They keep running on the server when the connection drops or Tabby quits, and the tabs come back where you left them. It uses tmux on the server.',
            applicationCategory: 'DeveloperApplication',
            applicationSubCategory: 'Tabby terminal plugin',
            operatingSystem: 'Windows, macOS, Linux',
            url: `${ORIGIN}/`,
            downloadUrl: NPM,
            installUrl: `${ORIGIN}/#install`,
            screenshot: `${ORIGIN}/og-image.png`,
            license: 'https://www.gnu.org/licenses/gpl-3.0.html',
            isAccessibleForFree: true,
            author,
            sameAs: [REPO, NPM],
        }],
        faq: [
            {
                q: 'Do I need to know tmux to use tomux?',
                a: '<p>No. tomux starts tmux on the server for you and shows each of its windows as a Tabby tab. You open, rename, scroll, copy from and close those tabs like local ones. tmux has to be installed on the server (2.1 or newer, 3.x recommended); tomux does not install it.</p>',
            },
            {
                q: 'What happens when the connection drops or I quit Tabby?',
                a: '<p>Everything keeps running on the server. When Tabby starts again, the tomux tabs of its main window come back, each showing the same terminal with its history. A tab connects when it is first shown, as Tabby’s SSH tabs do. Terminals that were opened on the server in the meantime appear as extra tabs.</p>',
            },
            {
                q: 'What does the server need?',
                a: '<p>An SSH login that a Tabby SSH profile can use, and tmux 2.1 or newer (3.x recommended). Nothing else is installed on the server.</p>',
            },
            {
                q: 'Does it work with my SSH keys and jump hosts?',
                a: '<p>Yes. tomux connects through the Tabby SSH profile you pick, so it uses that profile’s login, keys, jump hosts and host-key checks. The tomux tabs of a host share its SSH connection.</p>',
            },
            {
                q: 'Does closing a tab stop what runs in it?',
                a: '<p>Yes. Closing a tomux tab closes that terminal on the server, as closing a local tab ends its shell. Quitting Tabby, a crash or a dropped network does not: those terminals keep running and their tabs come back.</p>',
            },
            {
                q: 'Can I split a tomux tab into panes?',
                a: '<p>No. Each tab shows one tmux window. If that window has several tmux panes, the tab shows the active one and the others keep running.</p>',
            },
            {
                q: 'Is it free?',
                a: `<p>Yes. tomux is open source under the GPL-3.0 licence. The <a href="${REPO}">source is on GitHub</a>, and so are <a href="${REPO}/issues">bug reports and ideas</a>.</p>`,
            },
        ],
    },
    {
        id: 'compare',
        path: '/compare/',
        out: 'compare/index.html',
        content: 'compare.html',
        title: 'Persistent remote terminal tabs compared: Tabby + tomux and the alternatives',
        description: 'How Windows Terminal, iTerm2, WezTerm, VS Code, tabby-tmux, Wave and Termius compare with Tabby + tomux for terminals on a server that survive disconnects.',
        inSitemap: true,
        jsonLd: [{
            '@type': 'ItemList',
            name: 'Comparisons with Tabby + tomux',
            itemListElement: COMPARISONS.map((item, i) => ({
                '@type': 'ListItem',
                position: i + 1,
                name: `${item.label} vs Tabby + tomux`,
                url: `${ORIGIN}${item.href}`,
            })),
        }],
        faq: [
            {
                q: 'Which terminal keeps my SSH sessions running after a disconnect?',
                a: '<p>A plain SSH tab doesn’t: when the connection drops, the shell on the server normally ends with it. Something on the server has to keep it running. Tabby + tomux, iTerm2’s tmux integration, VS Code with tmux-integrated and tabby-tmux use tmux for that. WezTerm runs its own multiplexer on the server, and Wave its own job manager when durable sessions are turned on.</p>',
            },
            {
                q: 'Is there an iTerm2-style tmux integration for Windows and Linux?',
                a: '<p>Yes. Tabby runs on Windows, macOS and Linux, and two Tabby plugins use tmux control mode, as iTerm2 does: tomux shows each tmux window as a Tabby tab, and tabby-tmux shows a whole tmux session in one Tabby tab with a window bar at the bottom. In VS Code, tmux-integrated shows each tmux window as a terminal tab.</p>',
            },
            {
                q: 'Do I have to install anything on the server?',
                a: '<p>With tomux, only tmux, which many servers already have. iTerm2’s integration, tmux-integrated and tabby-tmux also need tmux. WezTerm’s SSH multiplexing needs WezTerm on the server, VS Code’s Remote - SSH installs VS Code Server there, and Wave starts its own job manager there for durable sessions.</p>',
            },
        ],
    },
    {
        id: 'vs-windows-terminal',
        path: '/windows-terminal-vs-tabby-tomux/',
        out: 'windows-terminal-vs-tabby-tomux/index.html',
        content: 'vs-windows-terminal.html',
        title: 'Windows Terminal vs Tabby + tomux for SSH: tabs that survive disconnects',
        description: 'In Windows Terminal each server tab is its own ssh session that ends when the connection drops. With Tabby + tomux, server tabs keep running and come back.',
        inSitemap: true,
        jsonLd: [comparison('/windows-terminal-vs-tabby-tomux/', 'Windows Terminal vs Tabby + tomux for remote work over SSH', ['Windows Terminal', 'Tabby', 'SSH', 'tmux'])],
        faq: [
            {
                q: 'Does Windows Terminal support tmux control mode?',
                a: '<p>No. Support for tmux control mode has been requested in Windows Terminal’s issue #3656 since 2019. In October 2026 a maintainer wrote there that two pull requests exist and that neither is close to being merged.</p>',
            },
            {
                q: 'Can Windows Terminal reopen my SSH tabs after a restart?',
                a: '<p>It can restore its windows and tab layout, including each pane’s profile, but not the contents of the panes. A shell that ran on the server in an SSH tab is gone, unless you started tmux or screen in it yourself.</p>',
            },
            {
                q: 'Can I use tmux inside Windows Terminal instead?',
                a: '<p>Yes. Run <code>ssh</code> and then tmux in a tab. tmux then draws its own windows and status bar inside that one tab, and you switch between them with tmux’s keys. tomux shows each tmux window as its own Tabby tab instead.</p>',
            },
            {
                q: 'Does tomux need OpenSSH or WSL on Windows?',
                a: '<p>No. tomux connects through Tabby’s own SSH client, using a Tabby SSH profile. tmux runs on the server, not on your Windows computer.</p>',
            },
        ],
    },
    {
        id: 'vs-iterm2',
        path: '/iterm2-tmux-integration-vs-tabby-tomux/',
        out: 'iterm2-tmux-integration-vs-tabby-tomux/index.html',
        content: 'vs-iterm2.html',
        title: 'iTerm2 tmux integration vs Tabby + tomux, for Windows, macOS and Linux',
        description: 'Like iTerm2’s tmux -CC integration, tomux shows tmux windows on a server as native tabs, in Tabby on Windows, macOS and Linux, without typing tmux -CC.',
        inSitemap: true,
        jsonLd: [comparison('/iterm2-tmux-integration-vs-tabby-tomux/', 'iTerm2 tmux integration vs Tabby + tomux', ['iTerm2', 'tmux control mode', 'Tabby', 'tmux'])],
        faq: [
            {
                q: 'Is there an iTerm2 tmux integration for Windows or Linux?',
                a: '<p>iTerm2 runs only on macOS. tomux brings the same approach to Tabby, which runs on Windows, macOS and Linux: it runs tmux in control mode on the server and shows each tmux window as a native tab.</p>',
            },
            {
                q: 'Do I need to run tmux -CC with tomux?',
                a: '<p>No. You pick a tomux profile, which names a Tabby SSH profile and a tmux session. tomux connects, creates the session if it doesn’t exist, and opens its windows as tabs.</p>',
            },
            {
                q: 'Does tomux show tmux panes as split panes, like iTerm2?',
                a: '<p>No. Each tomux tab shows one tmux window. If the window has several panes, the tab shows the active pane and the others keep running.</p>',
            },
            {
                q: 'What happens when I close a tab?',
                a: '<p>In both, closing a tab closes its tmux window on the server. Quitting the app or losing the connection leaves the tmux session running.</p>',
            },
        ],
    },
    {
        id: 'vs-wezterm',
        path: '/wezterm-vs-tabby-tomux/',
        out: 'wezterm-vs-tabby-tomux/index.html',
        content: 'vs-wezterm.html',
        title: 'WezTerm SSH multiplexing vs Tabby + tomux for remote terminals',
        description: 'WezTerm’s SSH multiplexing needs WezTerm installed on the server. Tabby + tomux needs only tmux there, and shows the server’s terminals as Tabby tabs.',
        inSitemap: true,
        jsonLd: [comparison('/wezterm-vs-tabby-tomux/', 'WezTerm vs Tabby + tomux for persistent remote terminals', ['WezTerm', 'Tabby', 'SSH', 'tmux'])],
        faq: [
            {
                q: 'Does WezTerm need to be installed on the server?',
                a: '<p>For SSH domains with WezTerm’s multiplexing, yes: its documentation says a compatible version of WezTerm must be installed on the remote system. Without multiplexing, WezTerm opens plain SSH tabs, which are lost when the connection drops.</p>',
            },
            {
                q: 'What does tomux need on the server?',
                a: '<p>Only tmux, 2.1 or newer (3.x recommended), and an SSH login that a Tabby SSH profile can use.</p>',
            },
            {
                q: 'Can I use WezTerm with tmux instead?',
                a: '<p>Yes. Run <code>ssh</code> and then tmux in a WezTerm tab. tmux then draws its own windows inside that tab, and you switch between them with tmux’s keys. tomux shows each tmux window as its own tab instead.</p>',
            },
        ],
    },
    {
        id: 'vs-vscode',
        path: '/vscode-tmux-integrated-vs-tabby-tomux/',
        out: 'vscode-tmux-integrated-vs-tabby-tomux/index.html',
        content: 'vs-vscode.html',
        title: 'VS Code + tmux-integrated vs Tabby + tomux: persistent remote terminals',
        description: 'tmux-integrated shows tmux windows as VS Code terminal tabs, next to your editor. tomux shows them as Tabby tabs. How they compare, and which to choose.',
        inSitemap: true,
        jsonLd: [comparison('/vscode-tmux-integrated-vs-tabby-tomux/', 'VS Code with tmux-integrated vs Tabby + tomux', ['Visual Studio Code', 'tmux-integrated', 'Tabby', 'tmux'])],
        faq: [
            {
                q: 'Is tomux based on tmux-integrated?',
                a: '<p>Partly. tomux includes code ported from tmux-integrated: the tmux control mode client, the encoding of typed input and the handling of window titles. Each ported file names its origin, and the NOTICE file lists them. The Tabby side, connecting and restoring tabs are tomux’s own.</p>',
            },
            {
                q: 'Does tmux-integrated need anything on the server?',
                a: '<p>tmux, 2.1 or newer. On a server you open with VS Code’s Remote - SSH, the extension runs in VS Code’s remote extension host, and Remote - SSH installs VS Code Server on the server.</p>',
            },
            {
                q: 'Does tmux-integrated work in Cursor or VSCodium?',
                a: '<p>It is published on the VS Code Marketplace and on Open VSX, which Cursor and VSCodium use.</p>',
            },
        ],
    },
    {
        id: 'vs-tabby-tmux',
        path: '/tabby-tmux-vs-tabby-tomux/',
        out: 'tabby-tmux-vs-tabby-tomux/index.html',
        content: 'vs-tabby-tmux.html',
        title: 'tabby-tmux vs tomux: two tmux control mode plugins for Tabby',
        description: 'tabby-tmux shows a tmux session in one Tabby tab with its own window bar and splits. tomux gives each tmux window a real Tabby tab. Which one fits you.',
        inSitemap: true,
        jsonLd: [comparison('/tabby-tmux-vs-tabby-tomux/', 'tabby-tmux vs tomux: two tmux plugins for Tabby', ['tabby-tmux', 'Tabby', 'tmux control mode'])],
        faq: [
            {
                q: 'What is the difference between tabby-tmux and tomux?',
                a: '<p>Where the tmux windows go. tabby-tmux shows a whole tmux session in one Tabby tab, with its own window bar at the bottom of that tab and tmux panes as splits. tomux opens each tmux window as its own Tabby tab, next to your other tabs, and shows one pane per tab.</p>',
            },
            {
                q: 'Can tomux use tmux on my own computer?',
                a: '<p>tomux connects through a Tabby SSH profile, so tmux runs on the host that profile reaches. tabby-tmux enters tmux mode from any terminal tab, so it can also use tmux on your own computer.</p>',
            },
            {
                q: 'Which tmux version do they need?',
                a: '<p>tabby-tmux needs tmux 3.1 or newer. tomux needs tmux 2.1 or newer, and recommends 3.x.</p>',
            },
        ],
    },
    {
        id: 'vs-wave',
        path: '/wave-terminal-vs-tabby-tomux/',
        out: 'wave-terminal-vs-tabby-tomux/index.html',
        content: 'vs-wave.html',
        title: 'Wave Terminal durable sessions vs Tabby + tomux',
        description: 'Wave’s durable sessions and tomux both keep remote shells running through disconnects and restarts. Wave uses its own job manager, tomux uses tmux.',
        inSitemap: true,
        jsonLd: [comparison('/wave-terminal-vs-tabby-tomux/', 'Wave Terminal durable sessions vs Tabby + tomux', ['Wave Terminal', 'Tabby', 'SSH', 'tmux'])],
        faq: [
            {
                q: 'Are Wave’s durable sessions on by default?',
                a: '<p>Not for SSH connections. Wave’s documentation says durable sessions are off by default for them, and are turned on with the <code>term:durable</code> setting, for all connections or one at a time.</p>',
            },
            {
                q: 'Can I reach my sessions from another computer?',
                a: '<p>A tomux session is an ordinary tmux session, so you can attach to it from any SSH client with <code>tmux attach</code>. Windows you create there open as tabs in tomux. Wave’s page on durable sessions doesn’t describe attaching to one from outside Wave.</p>',
            },
            {
                q: 'What happens when the server reboots?',
                a: '<p>In both, the sessions end: a reboot stops tmux, and Wave shows a durable session as lost. Programs have to be started again.</p>',
            },
        ],
    },
    {
        id: 'vs-termius',
        path: '/termius-vs-tabby-tomux/',
        out: 'termius-vs-tabby-tomux/index.html',
        content: 'vs-termius.html',
        title: 'Termius vs Tabby + tomux: auto-reconnect or terminals that keep running',
        description: 'Termius reconnects dropped SSH tabs. tomux keeps the terminals running on the server with tmux, and brings their tabs back after a disconnect or restart.',
        inSitemap: true,
        jsonLd: [comparison('/termius-vs-tabby-tomux/', 'Termius vs Tabby + tomux', ['Termius', 'Tabby', 'SSH', 'tmux'])],
        faq: [
            {
                q: 'Does Termius keep my programs running after a disconnect?',
                a: '<p>Termius says it reconnects you automatically and keeps the earlier output in the tab. Its documentation doesn’t say whether programs started in that tab keep running on the server in the meantime. To be sure they do, run them in tmux or screen, or use Mosh, which Termius supports and which needs <code>mosh-server</code> on the host.</p>',
            },
            {
                q: 'Can I reach a tomux session from my phone?',
                a: '<p>Yes, from any SSH app, Termius included. A tomux session is an ordinary tmux session, so log in and run <code>tmux attach -t</code> with the session’s name (<code>main</code> unless you changed it). Windows you open there appear as tabs in tomux.</p>',
            },
            {
                q: 'Is Termius free?',
                a: '<p>Termius has a free Starter plan with SSH and SFTP. Syncing hosts across mobile and desktop is part of its paid plans. Termius is a commercial product; tomux and Tabby are free and open source.</p>',
            },
        ],
    },
    {
        id: '404',
        path: '/404.html',
        out: '404.html',
        content: '404.html',
        title: 'Page not found | tomux for Tabby',
        description: 'This page doesn’t exist. tomux is a Tabby plugin that opens a server’s terminals as Tabby tabs that survive disconnects and restarts.',
        inSitemap: false,
        noindex: true,
        jsonLd: [],
        faq: [],
    },
]
