// SPDX-License-Identifier: GPL-3.0-only
/** Spec plugin-release, "Loaded version is visible". */

// Replaced at build time from package.json: by webpack's DefinePlugin in the
// bundle, and by `define` in vitest.config.mjs in the specs.
declare const __TOMUX_VERSION__: string

/** The plugin's version, as written in package.json (its only source). */
export const TOMUX_VERSION: string = __TOMUX_VERSION__
