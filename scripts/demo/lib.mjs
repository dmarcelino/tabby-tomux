// SPDX-License-Identifier: GPL-3.0-only
// Shared by the demo recording scripts: start and quit Tabby on its DevTools port,
// capture screencast frames, and draw captions, cards and click ripples on the page.
import { execFileSync, spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { connect, sleep } from './cdp.mjs'
import { dataDir } from './setup.mjs'

export { sleep }

const here = path.dirname(fileURLToPath(import.meta.url))
export const framesDir = path.join(here, '.work', 'frames')
const PORT = 9222
export const WIDTH = 960
export const HEIGHT = 600
const tabbyApp = process.env.TABBY_APP
    ?? ['/Applications/Tabby.app', path.join(os.homedir(), 'Applications', 'Tabby.app')].find(p => fs.existsSync(p))
    ?? '/Applications/Tabby.app'
const tabbyBin = path.join(tabbyApp, 'Contents', 'MacOS', 'Tabby')

const frames = []
let frameNo = 0
let session
let typeDelayMs = 55

/** The DevTools session of the running Tabby. */
export const page = () => session

export function setTypeDelay (ms) {
    typeDelayMs = ms
}

/** Run tmux as the demo user on the demo host; '' on failure. */
export const hostTmux = (...args) => {
    try {
        return execFileSync('docker', ['exec', '-u', 'demo', 'tomux-demo', 'tmux', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    } catch {
        return ''
    }
}

export async function waitFor (what, check, timeoutMs = 20000) {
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
        #demo-caption { position: fixed; left: 50%; bottom: 96px; transform: translateX(-50%);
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

export function checkTabby () {
    if (!fs.existsSync(tabbyBin)) {
        throw new Error(`Tabby not found at ${tabbyApp}: set TABBY_APP`)
    }
}

export function resetFrames () {
    fs.rmSync(framesDir, { recursive: true, force: true })
    fs.mkdirSync(framesDir, { recursive: true })
}

export function writeFrames () {
    fs.writeFileSync(path.join(framesDir, 'frames.json'), JSON.stringify(frames, null, 1))
    console.log(`${frameNo} frames in ${framesDir}`)
}

/** Start Tabby with the demo data folder and wait for the plugin. */
export async function launch () {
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

export async function startCapture () {
    session.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
        const file = `${String(frameNo++).padStart(4, '0')}.png`
        fs.writeFileSync(path.join(framesDir, file), Buffer.from(data, 'base64'))
        frames.push({ file, t: metadata.timestamp })
        session.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
    })
    await session.send('Page.startScreencast', { format: 'png', maxWidth: WIDTH, maxHeight: HEIGHT, everyNthFrame: 1 })
}

/** Mark the end of a capture segment: make-gif.mjs caps the gap after it. */
export async function stopCapture () {
    await session.send('Page.stopScreencast').catch(() => {})
    frames.push({ file: null, t: Date.now() / 1000 })
}

export const caption = text => session.eval(`window.__demoCaption(${JSON.stringify(text)})`)
export const card = (title, sub) => session.eval(`window.__demoCard(${JSON.stringify(title)}, ${JSON.stringify(sub)})`)

/** Type text into the focused element, a character at a time, then Enter. */
export async function type (text, enter = true) {
    for (const ch of text) {
        await session.send('Input.insertText', { text: ch })
        await sleep(typeDelayMs + Math.random() * 30)
    }
    if (enter) {
        await sleep(200)
        await pressKey('Enter')
    }
}

const KEYS = {
    Enter: { code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' },
    Escape: { code: 'Escape', windowsVirtualKeyCode: 27 },
    ArrowDown: { code: 'ArrowDown', windowsVirtualKeyCode: 40 },
}
const MODIFIERS = { alt: 1, ctrl: 2, meta: 4, shift: 8 }

/** A real key press. `key` is a name from KEYS or a single letter; modifiers like ['meta', 'shift']. */
export async function pressKey (key, modifiers = []) {
    const mask = modifiers.reduce((m, k) => m | MODIFIERS[k], 0)
    const def = KEYS[key] ?? { code: `Key${key.toUpperCase()}`, windowsVirtualKeyCode: key.toUpperCase().charCodeAt(0) }
    const text = mask & (MODIFIERS.meta | MODIFIERS.ctrl | MODIFIERS.alt) ? undefined : (def.text ?? (KEYS[key] ? undefined : key))
    const base = { key, code:def.code, windowsVirtualKeyCode: def.windowsVirtualKeyCode, modifiers: mask }
    await session.send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', ...base, ...(text ? { text } : {}) })
    await session.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base })
}

/** The centre of an element, from a page expression that returns it. */
export const centre = selectorExpr =>
    session.eval(`(() => { const r = (${selectorExpr}).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })()`)

const restPointer = () => session.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: WIDTH / 2, y: HEIGHT - 120 })

/** Click an element with a ripple, then move the pointer away from the tab bar. */
export async function click (selectorExpr, { button = 'left', clickCount = 1 } = {}) {
    const r = await centre(selectorExpr)
    await session.eval(`window.__demoRipple(${r.x}, ${r.y})`)
    await sleep(150)
    await session.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: r.x, y: r.y })
    for (const type of ['mousePressed', 'mouseReleased']) {
        await session.send('Input.dispatchMouseEvent', { type, x: r.x, y: r.y, button, clickCount })
    }
    // Move the pointer off the tab bar so no hover tooltip or tab buttons stay visible.
    await sleep(120)
    await restPointer()
}

/** Mouse wheel over a point, in `steps` notches of `deltaY` pixels each (negative scrolls up). */
export async function wheel (x, y, deltaY, steps = 1, gapMs = 60) {
    await session.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
    for (let i = 0; i < steps; i++) {
        await session.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY })
        await sleep(gapMs)
    }
}

/** Press at `from`, move to `to` in a few steps, release: a text selection. */
export async function drag (from, to, steps = 12, gapMs = 30) {
    await session.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: from.x, y: from.y })
    await session.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: from.x, y: from.y, button: 'left', clickCount: 1 })
    for (let i = 1; i <= steps; i++) {
        const x = from.x + (to.x - from.x) * i / steps
        const y = from.y + (to.y - from.y) * i / steps
        await session.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'left', buttons: 1 })
        await sleep(gapMs)
    }
    await session.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: to.x, y: to.y, button: 'left', clickCount: 1 })
}

export const tabHeader = title => `[...document.querySelectorAll('tab-header')].find(t => t.innerText.includes(${JSON.stringify(title)}))`
export const tabHeaderAt = index => `document.querySelectorAll('tab-header')[${index}]`
export const tabTitles = () => session.eval(`[...document.querySelectorAll('tab-header .name')].map(t => t.innerText.trim())`)
export const plusButton = `document.querySelector('button.btn-tab-bar [data-icon=plus]').closest('button')`

export async function quitTabby () {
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

/** Run a recording; on failure, quit Tabby and exit 1. */
export function run (main) {
    main().catch(async e => {
        console.error(e)
        try {
            await session?.eval(`require('tabby-core') && __tomuxDev.injector.get(require('tabby-core').HostAppService).quit()`)
        } catch { }
        process.exit(1)
    })
}
