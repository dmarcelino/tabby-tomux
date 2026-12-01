// SPDX-License-Identifier: GPL-3.0-only
import { readFileSync } from 'fs'
import { defineConfig } from 'vitest/config'

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

export default defineConfig({
    // Same constant webpack defines, so the specs see the real version.
    define: {
        __TOMUX_VERSION__: JSON.stringify(version),
    },
    test: {
        environment: 'node',
        include: ['src/**/*.spec.ts', 'site/**/*.spec.ts'],
        passWithNoTests: true,
    },
})
