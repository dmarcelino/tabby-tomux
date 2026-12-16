// SPDX-License-Identifier: GPL-3.0-only
// The project website (site/, built by `npm run site`): one test per requirement of the
// project-website spec that can be checked on the built files. Layout at phone width and in
// dark mode is checked by hand (see openspec/changes/archive/2026-12-01-add-project-website/tasks.md).
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { beforeAll, describe, expect, test } from 'vitest'

const root = path.resolve(__dirname, '..')
const ORIGIN = 'https://tabby-tomux.dariomarcelino.com'

interface Page { file: string, path: string }

const home: Page = { file: 'index.html', path: '/' }
const compare: Page = { file: 'compare/index.html', path: '/compare/' }
const notFound: Page = { file: '404.html', path: '/404.html' }
const COMPARISONS: Page[] = [
    'windows-terminal-vs-tabby-tomux',
    'iterm2-tmux-integration-vs-tabby-tomux',
    'wezterm-vs-tabby-tomux',
    'vscode-tmux-integrated-vs-tabby-tomux',
    'tabby-tmux-vs-tabby-tomux',
    'wave-terminal-vs-tabby-tomux',
    'termius-vs-tabby-tomux',
].map(slug => ({ file: `${slug}/index.html`, path: `/${slug}/` }))
const LISTED = [home, compare, ...COMPARISONS]
const ALL = [...LISTED, notFound]

const tempDir = (prefix: string) => fs.mkdtempSync(path.join(os.tmpdir(), prefix))

/** Run site/build.mjs from the repo at `repo` into `out`. */
function build (repo: string, out: string) {
    return spawnSync(process.execPath, [path.join(repo, 'site', 'build.mjs'), out], { encoding: 'utf8' })
}

/** Every match of a global regex, as arrays of groups. */
function all (text: string, re: RegExp): string[][] {
    const found: string[][] = []
    for (let m = re.exec(text); m; m = re.exec(text)) { found.push([...m]) }
    return found
}

/** Remove tags, again until none are left, so pieces of tags can't join into a new one. */
function stripTags (html: string): string {
    let previous
    do {
        previous = html
        html = html.replace(/<[^>]*>/g, '')
    } while (html !== previous)
    return html
}

const text = (html: string) => stripTags(html).replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim()

/** Every `<script …>` start tag in a page. */
const scriptTags = (html: string): string[] => all(html, /<script\b[^>]*>/gi).map(([tag]) => tag)

/** Whether a link points to this author's own sites or repositories rather than another tool's. */
function isOwnLink (href: string): boolean {
    const url = new URL(href)
    return url.hostname === 'dariomarcelino.com' || url.hostname.endsWith('.dariomarcelino.com') ||
        (url.hostname === 'github.com' && url.pathname.startsWith('/dmarcelino/'))
}

/** The JSON-LD `@graph` of a page (empty when it has none). */
function jsonLd (html: string): Array<Record<string, unknown>> {
    return all(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)
        .flatMap(([, json]) => JSON.parse(json) as { '@graph': Array<Record<string, unknown>> })
        .flatMap(doc => doc['@graph'])
}

/** The visible FAQ questions of a page, in order. */
function faqHeadings (html: string): string[] {
    const faq = /<div class="faq">([\s\S]*?)<\/div>/.exec(html)?.[1] ?? ''
    return all(faq, /<h3[^>]*>([\s\S]*?)<\/h3>/g).map(([, h]) => text(h))
}

/** A copy of the parts of the repo the build reads. */
function copyRepo (prefix: string): string {
    const repo = tempDir(prefix)
    fs.cpSync(path.join(root, 'site'), path.join(repo, 'site'), { recursive: true })
    fs.mkdirSync(path.join(repo, 'doc'))
    for (const gif of ['demo.gif', 'demo-tmux.gif']) {
        fs.copyFileSync(path.join(root, 'doc', gif), path.join(repo, 'doc', gif))
    }
    return repo
}

describe('site spec helpers', () => {
    test('scriptTags finds script tags in any letter case', () => {
        expect(scriptTags('<script type="application/ld+json"></script><SCRIPT src="x.js"></SCRIPT><Script>')).toEqual([
            '<script type="application/ld+json">', '<SCRIPT src="x.js">', '<Script>',
        ])
    })

    test('isOwnLink goes by the host, not by text anywhere in the URL', () => {
        expect(isOwnLink('https://dariomarcelino.com/')).toBe(true)
        expect(isOwnLink('https://tabby-drop-n-paste.dariomarcelino.com/')).toBe(true)
        expect(isOwnLink('https://github.com/dmarcelino/tabby-tomux/blob/main/NOTICE')).toBe(true)
        expect(isOwnLink('https://evil.example/?dariomarcelino.com')).toBe(false)
        expect(isOwnLink('https://notdariomarcelino.com/')).toBe(false)
        expect(isOwnLink('https://evil.example/github.com/dmarcelino/')).toBe(false)
        expect(isOwnLink('https://github.com/dmarcelinox/repo')).toBe(false)
    })
})

describe('project website', () => {
    const out = path.join(tempDir('tomux-site-'), '_site')
    const read = (file: string) => fs.readFileSync(path.join(out, file), 'utf8')

    beforeAll(() => {
        const result = build(root, out)
        expect(result.status, result.stderr).toBe(0)
    })

    test('has a landing page, a comparison hub, seven comparison pages and a 404 page, each with its own title, description and canonical URL', () => {
        const titles = new Set<string>()
        for (const page of ALL) {
            const html = read(page.file)
            expect(all(html, /<h1[\s>]/g), `${page.file}: one h1`).toHaveLength(1)
            const title = /<title>([^<]+)<\/title>/.exec(html)?.[1]
            expect(title, `${page.file}: title`).toBeTruthy()
            titles.add(title!)
            expect(html, `${page.file}: description`).toMatch(/<meta name="description" content="[^"]{50,160}">/)
            expect(html, `${page.file}: canonical`).toContain(`<link rel="canonical" href="${ORIGIN}${page.path}">`)
        }
        expect(titles.size).toBe(ALL.length)
        expect(read(notFound.file)).toMatch(/<meta name="robots" content="noindex">/)
    })

    test('the header links to every page, with the comparisons in a Compare menu, and marks the current one', () => {
        for (const page of ALL) {
            const nav = /<nav class="site-nav"[^>]*>([\s\S]*?)<\/nav>/.exec(read(page.file))![1]
            expect(nav).toContain('href="/"')
            const menus = all(nav, /<details class="nav-menu"([^>]*)>([\s\S]*?)<\/details>/g)
            expect(menus.map(([, attrs]) => attrs), `${page.file}: one menu open at a time`).toEqual([' name="site-menu"', ' name="site-menu"'])
            const menu = menus.map(([, , body]) => body).find(body => />Compare<\/summary>/.test(body))
            expect(menu, `${page.file}: Compare menu`).toBeTruthy()
            expect(menu).toMatch(/<summary(?: class="current")?>Compare<\/summary>/)
            for (const target of [compare, ...COMPARISONS]) {
                expect(menu, `${page.file}: menu entry ${target.path}`).toContain(`href="${target.path}"`)
            }
            const current = all(nav, /<a href="([^"]+)" aria-current="page">/g).map(([, href]) => href)
            expect(current).toEqual(page === notFound ? [] : [page.path])
            expect(menu!.includes('<summary class="current">')).toBe(page !== home && page !== notFound)
        }
    })

    test('the header has a Tabby Plugins menu linking to the other plugins’ sites', () => {
        for (const page of ALL) {
            const nav = /<nav class="site-nav"[^>]*>([\s\S]*?)<\/nav>/.exec(read(page.file))![1]
            const menu = all(nav, /<details class="nav-menu"[^>]*>([\s\S]*?)<\/details>/g)
                .map(([, body]) => body).find(body => /<summary>Tabby Plugins<\/summary>/.test(body))
            expect(menu, `${page.file}: Tabby Plugins menu`).toBeTruthy()
            expect(all(menu!, /<a href="([^"]+)">([^<]+)<\/a>/g).map(([, href, label]) => [label, href])).toEqual([
                ['tabby-drop-n-paste', 'https://tabby-drop-n-paste.dariomarcelino.com/'],
                ['tabby-bell-indicator', 'https://tabby-bell-indicator.dariomarcelino.com/'],
                ['tabby-browser-picker', 'https://tabby-browser-picker.dariomarcelino.com/'],
            ])
        }
    })

    test('the landing page shows both demo GIFs, copied from doc/, and links to the install steps first', () => {
        const html = read(home.file)
        expect(html).toMatch(/<img src="\/demo\.gif" width="960" height="600"\s+alt="[^"]{40,}">/)
        expect(html).toMatch(/<img src="\/demo-tmux\.gif" width="960" height="600" loading="lazy"\s+alt="[^"]{40,}">/)
        for (const gif of ['demo.gif', 'demo-tmux.gif']) {
            expect(fs.readFileSync(path.join(out, gif)).equals(fs.readFileSync(path.join(root, 'doc', gif))), gif).toBe(true)
            expect(fs.existsSync(path.join(root, 'site', gif)), `${gif} is not stored twice`).toBe(false)
        }
        expect(html).toMatch(/<h2 id="install">Install<\/h2>/)
        expect(html.indexOf('href="#install"')).toBeGreaterThan(-1)
        expect(html.indexOf('href="#install"')).toBeLessThan(html.indexOf('demo.gif'))
    })

    test('the landing page has the Claude Code section and links to the companion plugins', () => {
        const html = read(home.file)
        expect(html).toMatch(/<h2 id="claude-code">/)
        expect(html).toContain('https://tabby-drop-n-paste.dariomarcelino.com/')
        expect(html).toContain('https://tabby-bell-indicator.dariomarcelino.com/')
        expect(html).toContain('https://tabby-browser-picker.dariomarcelino.com/')
    })

    test('facts on the landing page match the README', () => {
        const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8').replace(/`/g, '')
        const html = text(read(home.file))
        for (const fact of [
            'Tabby 1.0.238 or newer',
            'tmux 2.1 or newer on the host (3.x recommended)',
            'tomux does not install tmux',
            'tomux: tmux session over SSH',
            'Session names cannot contain . or :',
            'Search for tabby-tomux.',
            'Tabby lists it as tomux, without the tabby- prefix.',
            'Lose the connection or quit Tabby, and everything keeps running on the server.',
            'alias claude=\'env -u TMUX -u TMUX_PANE claude\'',
            '"preferredNotifChannel": "terminal_bell"',
            'Ctrl+J',
            '@tomux-order',
        ]) {
            expect(readme, `README: ${fact}`).toContain(fact)
            expect(html, `site: ${fact}`).toContain(fact)
        }
    })

    test('the site does not mention the release version or the versions it was tested against', () => {
        for (const page of ALL) {
            const html = text(read(page.file))
            expect(html, page.file).not.toMatch(/early development|tested against|v0\.\d/i)
        }
    })

    test('each comparison page answers first, sources its claims and links to the install steps and the hub', () => {
        for (const page of COMPARISONS) {
            const html = read(page.file)
            expect(html, `${page.file}: lede right after the h1`).toMatch(/<\/h1>\s*<p class="lede">/)
            expect(html, `${page.file}: short answer`).toMatch(/<div class="answer">\s*<p><strong>Short answer:<\/strong>/)
            expect(html, `${page.file}: table`).toContain('<table class="compare">')
            expect(html, `${page.file}: install`).toContain('href="/#install"')
            expect(html, `${page.file}: hub`).toContain('href="/compare/"')
            const external = all(/<article class="prose">([\s\S]*)<\/article>/.exec(html)![1], /href="(https:\/\/[^"]+)"/g)
                .map(([, href]) => href)
                .filter(href => !isOwnLink(href))
            expect(external.length, `${page.file}: links to the other tool's own pages`).toBeGreaterThan(0)
        }
    })

    test('the comparison hub links to every comparison page', () => {
        const html = read(compare.file)
        const table = /<table class="compare compare-wide">([\s\S]*?)<\/table>/.exec(html)![1]
        for (const page of COMPARISONS) {
            expect(table, `table: ${page.path}`).toContain(`href="${page.path}"`)
            expect(html, `list: ${page.path}`).toMatch(new RegExp(`<ul class="compare-list">[\\s\\S]*href="${page.path}"`))
        }
    })

    test('pages run no JavaScript: their only scripts are JSON-LD', () => {
        for (const page of ALL) {
            for (const tag of scriptTags(read(page.file))) {
                expect(tag, page.file).toBe('<script type="application/ld+json">')
            }
            expect(read(page.file), `${page.file}: no inline event handlers`).not.toMatch(/\son[a-z]+="/i)
        }
    })

    test('looks like dariomarcelino.com, in light and dark mode', () => {
        const css = read('style.css')
        expect(css).toMatch(/--measure: 46rem;/)
        expect(css).toMatch(/@media \(prefers-color-scheme: dark\)\s*\{\s*:root \{\s*--bg: #101010;/)
    })

    test('structured data matches what the page shows', () => {
        const app = jsonLd(read(home.file)).find(item => item['@type'] === 'SoftwareApplication')
        expect(app?.name).toBe('tomux')
        expect(app?.url).toBe(`${ORIGIN}/`)
        for (const page of LISTED) {
            const html = read(page.file)
            const faq = jsonLd(html).find(item => item['@type'] === 'FAQPage') as { mainEntity: Array<{ name: string, acceptedAnswer: { text: string } }> } | undefined
            expect(faq, `${page.file}: FAQPage`).toBeTruthy()
            const visible = faqHeadings(html)
            expect(visible.length, `${page.file}: visible FAQ`).toBeGreaterThanOrEqual(3)
            expect(faq!.mainEntity.map(q => q.name)).toEqual(visible)
            for (const q of faq!.mainEntity) {
                expect(q.acceptedAnswer.text.length).toBeGreaterThan(20)
                expect(q.acceptedAnswer.text).not.toContain('<')
            }
        }
        for (const page of COMPARISONS) {
            const article = jsonLd(read(page.file)).find(item => item['@type'] === 'TechArticle')
            expect(article?.url, page.file).toBe(`${ORIGIN}${page.path}`)
        }
        const list = jsonLd(read(compare.file)).find(item => item['@type'] === 'ItemList') as { itemListElement: Array<{ url: string }> } | undefined
        expect(list?.itemListElement.map(item => item.url)).toEqual(COMPARISONS.map(page => `${ORIGIN}${page.path}`))
        expect(jsonLd(read(notFound.file))).toEqual([])
    })

    test('lists every page but the 404 page in sitemap.xml, named by robots.txt', () => {
        const locs = all(read('sitemap.xml'), /<loc>([^<]+)<\/loc>/g).map(([, loc]) => loc)
        expect(locs).toEqual(LISTED.map(page => `${ORIGIN}${page.path}`))
        expect(read('robots.txt')).toMatch(/^User-agent: \*\nAllow: \/\n/)
        expect(read('robots.txt')).toContain(`Sitemap: ${ORIGIN}/sitemap.xml`)
    })

    describe('a broken link fails the build and leaves no site', () => {
        /** A copy of the repo's site with `link` added to the 404 page. */
        function repoWithLink (link: string): string {
            const repo = copyRepo('tomux-site-broken-')
            fs.appendFileSync(path.join(repo, 'site', 'content', '404.html'), `<p><a href="${link}">broken</a></p>\n`)
            return repo
        }

        for (const [what, link] of [['a missing page', '/missing/'], ['a missing fragment', '/#nowhere'], ['a missing file', 'missing.png']]) {
            test(what, () => {
                const repo = repoWithLink(link)
                const brokenOut = path.join(repo, '_site')
                const result = build(repo, brokenOut)
                expect(result.status).not.toBe(0)
                expect(result.stderr).toMatch(/Site build failed: broken links:/)
                expect(result.stderr).toContain(`404.html: ${link}`)
                expect(fs.existsSync(brokenOut), 'no output folder').toBe(false)
            })
        }

        test('a duplicate id', () => {
            const repo = repoWithLink('/')
            fs.appendFileSync(path.join(repo, 'site', 'content', '404.html'), '<h2 id="main">again</h2>\n')
            const brokenOut = path.join(repo, '_site')
            const result = build(repo, brokenOut)
            expect(result.status).not.toBe(0)
            expect(result.stderr).toContain('404.html: id "main" used twice')
            expect(fs.existsSync(brokenOut), 'no output folder').toBe(false)
        })

        test('a link to a page folder without its trailing slash, with a fragment, is not broken', () => {
            const repo = repoWithLink('/compare#faq')
            const result = build(repo, path.join(repo, '_site'))
            expect(result.status, result.stderr).toBe(0)
        })
    })

    test('refuses an output folder that holds something other than an earlier build, and leaves it alone', () => {
        const dir = tempDir('tomux-site-not-a-build-')
        fs.writeFileSync(path.join(dir, 'keep.txt'), 'keep')
        const result = build(root, dir)
        expect(result.status).not.toBe(0)
        expect(result.stderr).toMatch(/refusing to build into .*: it is not empty and holds no earlier build/)
        expect(fs.readFileSync(path.join(dir, 'keep.txt'), 'utf8')).toBe('keep')

        const repoResult = build(root, root)
        expect(repoResult.status).not.toBe(0)
        expect(repoResult.stderr).toMatch(/refusing to build into .*: it holds the repo/)
        expect(fs.existsSync(path.join(root, 'site', 'build.mjs'))).toBe(true)
    })

    test('FAQ text cannot end the JSON-LD script element, whatever it contains', () => {
        const repo = copyRepo('tomux-site-jsonld-')
        const pages = path.join(repo, 'site', 'pages.mjs')
        const payload = 'Type &lt;/script&gt;&lt;script&gt;alert(1)&lt;/script&gt; or <<b>b> here.'
        fs.writeFileSync(pages, fs.readFileSync(pages, 'utf8').replace('<p>No. tomux starts tmux', () => `<p>${payload} No. tomux starts tmux`))
        const jsonOut = path.join(repo, '_site')
        const result = build(repo, jsonOut)
        expect(result.status, result.stderr).toBe(0)
        const html = fs.readFileSync(path.join(jsonOut, 'index.html'), 'utf8')
        const blocks = all(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g).map(([, json]) => json)
        expect(blocks).toHaveLength(1)
        expect(blocks[0]).not.toContain('<')
        const answer = (jsonLd(html).find(item => item['@type'] === 'FAQPage') as { mainEntity: Array<{ acceptedAnswer: { text: string } }> })
            .mainEntity[0].acceptedAnswer.text
        expect(answer).toContain('Type </script><script>alert(1)</script> or b> here.')
        expect(answer, 'the answer’s own markup is stripped').not.toMatch(/<\/?[pb]>/)
    })

    test('rebuilds over an earlier build', () => {
        const result = build(root, out)
        expect(result.status, result.stderr).toBe(0)
    })
})
