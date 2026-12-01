// SPDX-License-Identifier: GPL-3.0-only
import { readFileSync } from 'fs'
import * as path from 'path'
import { describe, expect, it } from 'vitest'
import { TOMUX_VERSION } from './version'

describe('TOMUX_VERSION', () => {
    it('is the version in package.json', () => {
        const pkg = JSON.parse(readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'))
        expect(pkg.version).toMatch(/^\d+\.\d+\.\d+/)
        expect(TOMUX_VERSION).toBe(pkg.version)
    })
})
