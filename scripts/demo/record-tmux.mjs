// SPDX-License-Identifier: GPL-3.0-only
// Record the demo for tmux users (doc/demo-tmux.gif): drive Tabby through its DevTools
// port and save every screencast frame to scripts/demo/.work/frames/NNNN.png, with
// timings in frames.json. Needs the demo host (host.sh) and a built plugin (npm run build).
// Then: node scripts/demo/make-gif.mjs doc/demo-tmux.gif. Set TABBY_APP if Tabby is not
// in /Applications or ~/Applications.
import { card, caption, checkTabby, click, hostTmux, launch, plusButton, quitTabby, resetFrames, run, sleep, startCapture, stopCapture, tabHeader, tabHeaderAt, tabTitles, type, waitFor, writeFrames } from './lib.mjs'
import { setup } from './setup.mjs'

async function main () {
    checkTabby()
    resetFrames()
    hostTmux('kill-server')
    setup({ variant: 'tmux' })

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
    await click(tabHeaderAt(0))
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
    writeFrames()
    console.log(`tmux windows at the end: ${windows.replace(/\n/g, ', ')}`)
}

run(main)
