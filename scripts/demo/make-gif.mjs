// SPDX-License-Identifier: GPL-3.0-only
// Turn the recorded frames into a GIF with ImageMagick, keeping each frame's real
// on-screen time. Usage: node scripts/demo/make-gif.mjs [--slow factor] [out.gif]
// (default doc/demo.gif). --slow 1.25 plays everything 25% slower: each frame is held
// 1.25 times as long, and the same frames are kept.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const framesDir = path.join(here, '.work', 'frames')
const argv = process.argv.slice(2)
let slow = 1
const slowAt = argv.indexOf('--slow')
if (slowAt >= 0) {
    slow = Number(argv[slowAt + 1])
    argv.splice(slowAt, 2)
    if (!(slow > 0)) {
        throw new Error('--slow needs a number above 0, such as 1.25')
    }
}
const out = path.resolve(argv[0] ?? path.join(here, '..', '..', 'doc', 'demo.gif'))

const MIN_FRAME_S = 0.1 // drop frames shown under 0.1 s (at most 10 fps): text changes don't need more, and the file stays small
const MAX_FRAME_S = 4 // longest a single still frame is held
const GAP_S = 0.6 // how long the last frame before a capture gap (Tabby restarting) is held

const frames = JSON.parse(fs.readFileSync(path.join(framesDir, 'frames.json'), 'utf8'))
const kept = []
for (let i = 0; i < frames.length; i++) {
    const f = frames[i]
    if (!f.file) {
        continue
    }
    const next = frames[i + 1]
    let d = next ? next.t - f.t : 1
    if (next && !next.file) {
        d = Math.min(d, GAP_S)
    }
    d = Math.min(d, MAX_FRAME_S)
    const prev = kept[kept.length - 1]
    if (prev && prev.d < MIN_FRAME_S) {
        // The previous frame was on screen too briefly: replace it with this one.
        kept.pop()
        d += prev.d
    }
    kept.push({ file: f.file, d })
}

const args = ['-loop', '0']
for (const { file, d } of kept) {
    args.push('-delay', String(Math.max(2, Math.round(d * slow * 100))), path.join(framesDir, file))
}
// One palette for all frames, without dithering, keeps unchanged areas identical between frames.
args.push('+dither', '+remap', '-layers', 'Optimize', out)
execFileSync('magick', args, { stdio: 'inherit' })

const total = kept.reduce((s, f) => s + f.d, 0) * slow
const size = fs.statSync(out).size
console.log(`${out}: ${kept.length} frames, ${total.toFixed(1)} s${slow === 1 ? '' : ` (slowed ${slow}x)`}, ${(size / 1024 / 1024).toFixed(2)} MB`)
