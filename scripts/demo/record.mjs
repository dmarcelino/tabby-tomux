// SPDX-License-Identifier: GPL-3.0-only
// Record the demo: drive Tabby through its DevTools port and save every screencast
// frame to scripts/demo/.work/frames/NNNN.png, with timings in frames.json.
// Needs the demo host (host.sh) and a built plugin (npm run build). make-gif.sh turns
// the frames into doc/demo.gif. Set TABBY_APP if Tabby is not in /Applications.
import { execFileSync, spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { connect, sleep } from './cdp.mjs'
import { dataDir, setup } from './setup.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const framesDir = path.join(here, '.work', 'frames')
const PORT = 9222
const WIDTH = 960
const HEIGHT = 600
const TYPE_DELAY_MS = 55
const tabbyApp = process.env.TABBY_APP
    ?? ['/Applications/Tabby.app', path.join(os.homedir(), 'Applications', 'Tabby.app')].find(p => fs.existsSync(p))
    ?? '/Applications/Tabby.app'
const tabbyBin = path.join(tabbyApp, 'Contents', 'MacOS', 'Tabby')

const frames = []
let frameNo = 0
let session

const hostTmux = (...args) => {
    try {
        return execFileSync('docker', ['exec', '-u', 'demo', 'tomux-demo', 'tmux', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    } catch {
        return ''
    }
}

async function waitFor (what, check, timeoutMs = 20000) {
    const deadline = Date.now() + timeoutMs
    while (Date.now() < deadline) {
        if (await check()) {
            return
        }
        await sleep(200)
    }
    throw new Error(`timed out waiting for ${what}`)
}

// Page helpers installed after each launch: a caption pill, a full-window card and a click ripple.
const PAGE_HELPERS = `
(() => {
    const style = document.createElement('style')
    style.textContent = \`
        #demo-caption { position: fixed; left: 50%; bottom: 48px; transform: translateX(-50%);
            z-index: 99999; padding: 9px 20px; border-radius: 22px; pointer-events: none;
            background: rgba(20, 24, 33, .92); color: #fff; border: 1px solid rgba(255,255,255,.18);
            font: 600 17px/1.3 -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
            box-shadow: 0 6px 24px rgba(0,0,0,.45); white-space: nowrap; transition: opacity .25s; }
        #demo-card { position: fixed; inset: 0; z-index: 99998; display: flex; flex-direction: column;
            align-items: center; justify-content: center; gap: 12px; background: #11151c; color: #fff;
            font: 600 30px/1.3 -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }
        #demo-card small { font-size: 19px; font-weight: 400; color: #9aa4b2; }
        .demo-ripple { position: fixed; z-index: 99999; width: 34px; height: 34px; margin: -17px 0 0 -17px;
            border-radius: 50%; border: 3px solid #60a5fa; background: rgba(96,165,250,.25); pointer-events: none;
            animation: demo-ripple .6s ease-out forwards; }
        @keyframes demo-ripple { from { transform: scale(.5); opacity: 1 } to { transform: scale(1.4); opacity: 0 } }
    \`
    document.head.appendChild(style)
    window.__demoCaption = text => {
        let el = document.getElementById('demo-caption')
        if (!text) { el?.remove(); return }
        if (!el) { el = document.createElement('div'); el.id = 'demo-caption'; document.body.appendChild(el) }
        el.textContent = text
    }
    window.__demoCard = (title, sub) => {
        document.getElementById('demo-card')?.remove()
        if (!title) { return }
        window.__demoCaption(null)
        const el = document.createElement('div')
        el.id = 'demo-card'
        el.innerHTML = '<div></div><small></small>'
        el.firstChild.textContent = title
        el.lastChild.textContent = sub ?? ''
        document.body.appendChild(el)
    }
    window.__demoRipple = (x, y) => {
        const el = document.createElement('div')
        el.className = 'demo-ripple'
        el.style.left = x + 'px'
        el.style.top = y + 'px'
        document.body.appendChild(el)
        setTimeout(() => el.remove(), 700)
    }
})()
`

async function launch () {
    const child = spawn(tabbyBin, [`--user-data-dir=${dataDir}`, `--remote-debugging-port=${PORT}`], {
        env: { ...process.env, TOMUX_DEV: '1', TABBY_CONFIG_DIRECTORY: dataDir },
        stdio: 'ignore',
        detached: true,
    })
    child.unref()
    session = await connect(PORT)
    await waitFor('Tabby to load the plugin', () => session.eval('!!window.__tomuxDev').catch(() => false), 30000)
    await session.eval(`require('@electron/remote').getCurrentWindow().setContentSize(${WIDTH}, ${HEIGHT})`)
    await session.eval(PAGE_HELPERS)
    await sleep(500)
}

async function startCapture () {
    session.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
        const file = `${String(frameNo++).padStart(4, '0')}.png`
        fs.writeFileSync(path.join(framesDir, file), Buffer.from(data, 'base64'))
        frames.push({ file, t: metadata.timestamp })
        session.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
    })
    await session.send('Page.startScreencast', { format: 'png', maxWidth: WIDTH, maxHeight: HEIGHT, everyNthFrame: 1 })
}

/** Mark the end of a capture segment: make-gif.sh caps the gap after it. */
async function stopCapture () {
    await session.send('Page.stopScreencast').catch(() => {})
    frames.push({ file: null, t: Date.now() / 1000 })
}

const caption = text => session.eval(`window.__demoCaption(${JSON.stringify(text)})`)
const card = (title, sub) => session.eval(`window.__demoCard(${JSON.stringify(title)}, ${JSON.stringify(sub)})`)

async function type (text, enter = true) {
    for (const ch of text) {
        await session.send('Input.insertText', { text: ch })
        await sleep(TYPE_DELAY_MS + Math.random() * 40)
    }
    if (enter) {
        await sleep(250)
        const key = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }
        await session.send('Input.dispatchKeyEvent', { type: 'keyDown', ...key, text: '\r' })
        await session.send('Input.dispatchKeyEvent', { type: 'keyUp', ...key })
    }
}

async function click (selectorExpr) {
    const r = await session.eval(`(() => { const r = (${selectorExpr}).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })()`)
    await session.eval(`window.__demoRipple(${r.x}, ${r.y})`)
    await sleep(150)
    for (const type of ['mousePressed', 'mouseReleased']) {
        await session.send('Input.dispatchMouseEvent', { type, x: r.x, y: r.y, button: 'left', clickCount: 1 })
    }
    // Move the pointer off the tab bar so no hover tooltip or tab buttons stay visible.
    await sleep(120)
    await session.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: WIDTH / 2, y: HEIGHT - 120 })
}

const tabHeader = title => `[...document.querySelectorAll('tab-header')].find(t => t.innerText.includes(${JSON.stringify(title)}))`
const tabTitles = () => session.eval(`[...document.querySelectorAll('tab-header .name')].map(t => t.innerText.trim())`)
const plusButton = `document.querySelector('button.btn-tab-bar [data-icon=plus]').closest('button')`

async function quitTabby () {
    await session.eval(`(() => { const c = require('tabby-core'); setTimeout(() => __tomuxDev.injector.get(c.HostAppService).quit(), 50) })()`)
    await session.closed
    await waitFor('Tabby to exit', async () => {
        try {
            await fetch(`http://127.0.0.1:${PORT}/json`)
            return false
        } catch {
            return true
        }
    })
    await sleep(500)
}

async function main () {
    if (!fs.existsSync(tabbyBin)) {
        throw new Error(`Tabby not found at ${tabbyApp}: set TABBY_APP`)
    }
    fs.rmSync(framesDir, { recursive: true, force: true })
    fs.mkdirSync(framesDir, { recursive: true })
    hostTmux('kill-server')
    setup()

    // Take 1: Tabby starts with the tomux profile as default and connects to a new session.
    await launch()
    await waitFor('the first tab to attach', () => hostTmux('list-clients', '-t', 'demo').trim() !== '')
    await sleep(1500)
    await startCapture()
    await caption('Each tmux window on the host is a native Tabby tab')
    await sleep(2800)

    await caption('Windows created in tmux open as tabs')
    await sleep(600)
    await type('tmux new-window -n top htop')
    await waitFor('the htop tab', async () => (await tabTitles()).includes('top'))
    await sleep(2800)

    await caption('Renaming a window in tmux renames its tab')
    await click(tabHeader('tmux:0'))
    await sleep(700)
    await type('tmux rename-window build')
    await waitFor('the rename', async () => (await tabTitles()).includes('build'))
    await sleep(2200)

    await caption('+ opens a new tmux window')
    await sleep(400)
    await click(plusButton)
    await waitFor('the third tab', async () => (await tabTitles()).length === 3)
    await sleep(1500)
    await type("tmux list-windows -F '#I: #W'")
    await sleep(2200)
    await type('clear; while sleep 1; do date +%T; done')
    await sleep(2500)

    await caption('Quit Tabby…')
    await sleep(1600)
    await card('Tabby is closed', 'tmux keeps every window running on the host')
    await sleep(2200)
    await stopCapture()
    await quitTabby()
    await sleep(4000) // let the clock run on while Tabby is closed

    // Take 2: relaunch; Tabby restores the tabs and tomux reattaches them.
    await launch()
    await card('Tabby is closed', 'tmux keeps every window running on the host')
    await startCapture()
    await sleep(600)
    await card(null)
    await caption('Relaunch: every window is back, still running')
    await waitFor('reattach', () => hostTmux('list-clients', '-t', 'demo').trim() !== '')
    await sleep(3000)
    await click(tabHeader('top'))
    await sleep(2500)
    await click(tabHeader('build'))
    await sleep(3000)
    await caption(null)
    await sleep(400)
    await stopCapture()

    const windows = hostTmux('list-windows', '-t', 'demo', '-F', '#I:#W').trim()
    await quitTabby()
    fs.writeFileSync(path.join(framesDir, 'frames.json'), JSON.stringify(frames, null, 1))
    console.log(`${frameNo} frames in ${framesDir}`)
    console.log(`tmux windows at the end: ${windows.replace(/\n/g, ', ')}`)
}

main().catch(async e => {
    console.error(e)
    try {
        await session?.eval(`require('tabby-core') && __tomuxDev.injector.get(require('tabby-core').HostAppService).quit()`)
    } catch { }
    process.exit(1)
})
