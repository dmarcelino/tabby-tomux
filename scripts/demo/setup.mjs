// SPDX-License-Identifier: GPL-3.0-only
// Create a separate Tabby data folder for the demo (scripts/demo/.work/tabby-data):
// a config with only the demo profiles, and this repository linked in as the plugin.
// Your own Tabby config is not read or changed. Run host.sh first.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../..')
const work = path.join(here, '.work')
export const dataDir = path.join(work, 'tabby-data')
const key = path.join(work, 'id_ed25519')

export function setup () {
    if (!fs.existsSync(key)) {
        throw new Error('no demo key: run scripts/demo/host.sh first')
    }
    fs.rmSync(dataDir, { recursive: true, force: true })
    fs.mkdirSync(path.join(dataDir, 'plugins', 'node_modules'), { recursive: true })
    fs.symlinkSync(repo, path.join(dataDir, 'plugins', 'node_modules', 'tabby-tomux'))

    // Pre-trust the container's host keys so no host-key prompt shows in the recording.
    // Tabby stores base64(sha256(key blob)), the same value as OpenSSH's SHA256 fingerprint.
    const scan = execFileSync('ssh-keyscan', ['-p', '2222', '127.0.0.1'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    const knownHosts = scan.split('\n').filter(l => l && !l.startsWith('#')).map(l => {
        const [, type, blob] = l.split(' ')
        const digest = createHash('sha256').update(Buffer.from(blob, 'base64')).digest('base64')
        return `    - host: 127.0.0.1\n      port: 2222\n      type: ${type}\n      digest: ${digest}`
    })
    if (!knownHosts.length) {
        throw new Error('ssh-keyscan found no host keys on 127.0.0.1:2222: is the demo host running?')
    }

    fs.writeFileSync(path.join(dataDir, 'config.yaml'), `version: 8
profiles:
  - id: ssh:demo
    type: ssh
    name: demo (ssh)
    options:
      host: 127.0.0.1
      port: 2222
      user: demo
      auth: publicKey
      privateKeys:
        - file://${key}
  - id: tomux:demo
    type: tomux
    name: demo
    color: '#3b82f6'
    icon: fas fa-layer-group
    options:
      sshProfileId: ssh:demo
      sessionName: demo
terminal:
  profile: tomux:demo
  fontSize: 15
ssh:
  knownHosts:
${knownHosts.join('\n')}
enableWelcomeTab: false
enableAnalytics: false
enableAutomaticUpdates: false
recoverTabs: true
language: en-US
`)
    return dataDir
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    console.log(`Tabby demo data folder: ${setup()}`)
}
