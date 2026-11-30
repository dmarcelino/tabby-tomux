// SPDX-License-Identifier: GPL-3.0-only
// Turn the frames from record.mjs into doc/demo.gif with ImageMagick, keeping each
// frame's real on-screen time. Usage: node scripts/demo/make-gif.mjs [out.gif]
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const framesDir = path.join(here, '.work', 'frames')
const out = path.resolve(process.argv[2] ?? path.join(here, '..', '..', 'doc', 'demo.gif'))

const MIN_FRAME_S = 0.05 // GIF players slow down delays under 2 cs; drop frames faster than 20 fps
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
    args.push('-delay', String(Math.max(2, Math.round(d * 100))), path.join(framesDir, file))
}
args.push('-layers', 'Optimize', out)
execFileSync('magick', args, { stdio: 'inherit' })

const total = kept.reduce((s, f) => s + f.d, 0)
const size = fs.statSync(out).size
console.log(`${out}: ${kept.length} frames, ${total.toFixed(1)} s, ${(size / 1024 / 1024).toFixed(2)} MB`)
