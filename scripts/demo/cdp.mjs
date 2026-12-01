// SPDX-License-Identifier: GPL-3.0-only
// Minimal Chrome DevTools Protocol client on Node's built-in WebSocket (Node 22+).

export const sleep = ms => new Promise(r => setTimeout(r, ms))

/** Wait for a page target on the DevTools port and connect to it. */
export async function connect (port, timeoutMs = 30000) {
    const deadline = Date.now() + timeoutMs
    let lastError
    while (Date.now() < deadline) {
        try {
            const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json()
            const page = targets.find(t => t.type === 'page' && t.webSocketDebuggerUrl)
            if (page) {
                return await openSession(page.webSocketDebuggerUrl)
            }
        } catch (e) {
            lastError = e
        }
        await sleep(300)
    }
    throw new Error(`no DevTools page on port ${port}: ${lastError?.message ?? 'timeout'}`)
}

function openSession (url) {
    return new Promise((resolve, reject) => {
        const ws = new WebSocket(url)
        let nextId = 1
        const pending = new Map()
        const listeners = new Map()
        const session = {
            send (method, params = {}) {
                const id = nextId++
                ws.send(JSON.stringify({ id, method, params }))
                return new Promise((res, rej) => pending.set(id, { res, rej, method }))
            },
            on (method, fn) {
                if (!listeners.has(method)) {
                    listeners.set(method, [])
                }
                listeners.get(method).push(fn)
            },
            /** Evaluate an expression in the page; awaits promises and returns the value. */
            async eval (expression) {
                const r = await session.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
                if (r.exceptionDetails) {
                    throw new Error(`eval failed: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`)
                }
                return r.result.value
            },
            close () {
                ws.close()
            },
            closed: new Promise(res => ws.addEventListener('close', () => res())),
        }
        ws.addEventListener('open', () => resolve(session))
        ws.addEventListener('error', e => reject(new Error(`websocket error: ${e.message ?? e}`)))
        ws.addEventListener('close', () => {
            for (const p of pending.values()) {
                p.rej(new Error(`connection closed during ${p.method}`))
            }
            pending.clear()
        })
        ws.addEventListener('message', ev => {
            const msg = JSON.parse(ev.data)
            if (msg.id !== undefined) {
                const p = pending.get(msg.id)
                pending.delete(msg.id)
                if (!p) {
                    return
                }
                if (msg.error) {
                    p.rej(new Error(`${p.method}: ${msg.error.message}`))
                } else {
                    p.res(msg.result)
                }
            } else {
                for (const fn of listeners.get(msg.method) ?? []) {
                    fn(msg.params)
                }
            }
        })
    })
}
