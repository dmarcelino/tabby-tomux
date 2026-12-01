// SPDX-License-Identifier: GPL-3.0-only
// Record the README demo (doc/demo.gif) for people who want a remote terminal that
// feels local: drive Tabby through its DevTools port and save every screencast frame
// to scripts/demo/.work/frames/NNNN.png, with timings in frames.json.
// Needs the demo host (host.sh) and a built plugin (npm run build). Then:
// node scripts/demo/make-gif.mjs. Set TABBY_APP if Tabby is not in /Applications or
// ~/Applications.
import {
    card, caption, checkTabby, click, drag, hostTmux, launch, page, plusButton, pressKey,
    quitTabby, resetFrames, run, setTypeDelay, sleep, startCapture, stopCapture, tabHeader, tabHeaderAt, tabTitles,
    type, waitFor, wheel, writeFrames,
} from './lib.mjs'
import { setup } from './setup.mjs'

const SESSION = 'work'
const profileButton = `document.querySelector('button.btn-tab-bar [data-icon=browsers]').closest('button')`
const selectorEntry = name => `[...document.querySelectorAll('ngb-modal-window .list-group-item')].find(e => e.innerText.trim().startsWith(${JSON.stringify(name)}) && e.innerText.includes('tmux session'))`
// The terminal of the selected tab. Tabby keeps other tabs laid out, but off-screen.
const visibleScreen = `[...document.querySelectorAll('.xterm-screen')].find(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.x >= 0 && r.x < innerWidth })`

/** The last build step the host has printed, from the pane running build.sh. */
function buildStep () {
    const text = hostTmux('capture-pane', '-p', '-t', `${SESSION}:build`)
    const steps = [...text.matchAll(/\[\s*(\d+)\/\d+\]/g)].map(m => Number(m[1]))
    return steps.length ? steps[steps.length - 1] : 0
}

/** Make the tomux profile the default, as README Setup step 3 does, so `+` opens tabs on the server. */
const makeTomuxDefault = () => page().eval(`(async () => {
    const config = __tomuxDev.injector.get(require('tabby-core').ConfigService)
    config.store.terminal.profile = 'tomux:demo'
    await config.save()
})()`)

async function main () {
    checkTabby()
    resetFrames()
    hostTmux('kill-server')
    setup({ variant: 'local' })
    setTypeDelay(25)

    // Take 1: Tabby starts with a local tab; the server is picked from the profile selector.
    await launch()
    await waitFor('the local tab', async () => (await tabTitles()).includes('laptop'))
    await card('Your server. Local tabs.', 'Work on a remote machine like it\'s your own computer')
    await sleep(800)
    await startCapture()
    await sleep(2300)
    await card(null)
    await sleep(400)

    await caption('Open tabs on the server, like local ones')
    await click(profileButton)
    await sleep(900)
    await click(selectorEntry('my-server'))
    await waitFor('the first server tab', () => hostTmux('list-clients', '-t', SESSION).trim() !== '')
    await makeTomuxDefault()
    await sleep(300)
    await type('cd app && ./build.sh')
    await sleep(1000)

    await click(plusButton)
    await waitFor('the second server tab', async () => (await tabTitles()).length === 3)
    await sleep(500)
    await type('htop')
    await sleep(1000)

    await click(plusButton)
    await waitFor('the third server tab', async () => (await tabTitles()).length === 4)
    await sleep(500)
    await type('tail -f app/logs/app.log')
    await sleep(1200)

    await caption('Rename, scroll and copy as usual')
    await click(tabHeaderAt(1))
    await sleep(400)
    await pressKey('r', ['meta'])
    await sleep(400)
    await type('build')
    await waitFor('the rename', async () => (await tabTitles()).includes('build'))
    await sleep(500)

    const screen = await page().eval(`(() => { const r = (${visibleScreen}).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height } })()`)
    const rows = Number(hostTmux('display', '-p', '-t', `${SESSION}:build`, '#{pane_height}').trim()) || 24
    const rowH = screen.h / rows
    const mid = { x: screen.x + screen.w / 2, y: screen.y + screen.h / 2 }
    await wheel(mid.x, mid.y, -120, 6, 70)
    await sleep(500)
    const row = Math.floor(rows * 0.45)
    const y = screen.y + rowH * (row + 0.5)
    await drag({ x: screen.x + 4, y }, { x: screen.x + Math.min(screen.w - 8, 560), y })
    await sleep(800) // Tabby clears the selection when it copies: let it be seen first
    await pressKey('c', ['meta'])
    await sleep(900)
    await wheel(mid.x, mid.y, 120, 6, 50)
    await sleep(600)

    await caption('Lose the connection, quit, reboot…')
    await sleep(1300)
    await card('…everything keeps running on the server.', '')
    await sleep(1800)
    await stopCapture()
    const stepAtQuit = buildStep()
    await quitTabby()
    await sleep(4000) // the build runs on while Tabby is closed

    // Take 2: relaunch; Tabby restores the tabs and tomux reattaches them.
    await launch()
    await card('…everything keeps running on the server.', '')
    await startCapture()
    await sleep(500)
    await card(null)
    await caption('Come back to exactly where you were')
    await waitFor('reattach', () => hostTmux('list-clients', '-t', SESSION).trim() !== '')
    await click(tabHeader('build'))
    await sleep(1800)
    const stepAfter = buildStep()
    await click(tabHeaderAt(2))
    await sleep(1100)
    await click(tabHeaderAt(3))
    await sleep(1100)
    await card('tomux for Tabby', 'powered by tmux')
    await sleep(2300)
    await stopCapture()

    const windows = hostTmux('list-windows', '-t', SESSION, '-F', '#I:#W').trim()
    await quitTabby()
    writeFrames()
    console.log(`tmux windows at the end: ${windows.replace(/\n/g, ', ')}`)
    console.log(`build step at quit: ${stepAtQuit}, after relaunch: ${stepAfter}`)
}

run(main)
