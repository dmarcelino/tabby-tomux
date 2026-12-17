// SPDX-License-Identifier: GPL-3.0-only
//
// Test helper (no .spec suffix so it can be shared): a stand-in for
// tabby-terminal's BaseSession, which needs Tabby's Angular runtime. It models
// the two ways output reaches the session's output streams (tabby-terminal's
// session.ts): through `emitOutput`, the middleware chain where Tabby and its
// plugins filter output, held until `releaseInitialDataBuffer()`; and straight
// through the protected `output` / `binaryOutput` subjects.
//
// Use it with: vi.mock('tabby-terminal', async () => ({ BaseSession: (await import('./baseSession.testing')).FakeBaseSession }))

/** The output logs of a `FakeBaseSession`; a spec's session type is `TomuxPaneSession & OutputLogs`. */
export interface OutputLogs {
    readonly filtered: string[]
    readonly direct: string[]
    readonly directBinary: Buffer[]
    readonly emitted: string[]
}

export class FakeBaseSession implements OutputLogs {
    open = false
    /** What was fed to the middleware chain (`emitOutput`), in order. */
    readonly filtered: string[] = []
    /** What the subclass wrote to `output` itself, skipping the chain, in order. */
    readonly direct: string[] = []
    /** What the subclass wrote to `binaryOutput` itself, in order. */
    readonly directBinary: Buffer[] = []
    /**
     * What reached `output$` (the screen), from either path, in order. Output
     * held until release keeps its pieces (BaseSession joins them into one).
     */
    readonly emitted: string[] = []
    protected readonly output = {
        next: (data: string): void => {
            this.direct.push(data)
            this.emitted.push(data)
        },
    }
    protected readonly binaryOutput = {
        next: (data: Buffer): void => {
            this.directBinary.push(data)
        },
    }
    private chainHeld: string[] = []
    private chainReleased = false

    constructor (protected logger: unknown) {}

    /** The chain passes output on unchanged; BaseSession holds it until release. */
    protected emitOutput (data: Buffer): void {
        const text = data.toString('utf-8')
        this.filtered.push(text)
        if (this.chainReleased) {
            this.emitted.push(text)
        } else {
            this.chainHeld.push(text)
        }
    }

    releaseInitialDataBuffer (): void {
        this.chainReleased = true
        this.emitted.push(...this.chainHeld)
        this.chainHeld = []
    }

    async destroy (): Promise<void> { /* nothing to release */ }
}
