// SPDX-License-Identifier: GPL-3.0-only
// Build setup modelled on tabby-tmux (MIT) and Tabby's own plugin config.
import path from 'path'
import * as url from 'url'
import * as fs from 'fs'
import webpack from 'webpack'
import { AngularWebpackPlugin } from '@ngtools/webpack'
import { createEs2015LinkerPlugin } from '@angular/compiler-cli/linker/babel'

const __dirname = url.fileURLToPath(new URL('.', import.meta.url))
// package.json is the only place the version is written; `npm version` updates the plugin too.
const { version } = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'package.json'), 'utf8'))

// Fails the build when code from an npm package ends up in dist/index.js. Everything
// tomux uses from npm must come from Tabby at runtime (see `externals`). Bundling a
// package has to be a deliberate change that also ships its licence notice.
class NoBundledPackagesPlugin {
    apply (compiler) {
        const { Compilation, WebpackError } = compiler.webpack
        compiler.hooks.thisCompilation.tap('NoBundledPackages', compilation => {
            compilation.hooks.processAssets.tap({ name: 'NoBundledPackages', stage: Compilation.PROCESS_ASSETS_STAGE_ADDITIONAL }, () => {
                const packages = new Map()
                const visit = m => {
                    if (m.modules) { m.modules.forEach(visit) } // concatenated modules
                    const match = /[\\/]node_modules[\\/]((?:@[^\\/]+[\\/])?[^\\/]+)[\\/](?!.*[\\/]node_modules[\\/])/.exec(m.resource || '')
                    if (match) {
                        const name = match[1].replace(/\\/g, '/')
                        if (!packages.has(name)) { packages.set(name, m.resource) }
                    }
                }
                for (const chunk of compilation.chunks) {
                    for (const m of compilation.chunkGraph.getChunkModulesIterable(chunk)) { visit(m) }
                }
                for (const [name, resource] of packages) {
                    compilation.errors.push(new WebpackError(
                        `npm package ${name} would be bundled into the plugin (${path.relative(__dirname, resource)}). ` +
                        'Load it from Tabby at runtime (webpack `externals`), or bundle it deliberately and ship its licence notice.',
                    ))
                }
            })
        })
    }
}

// `npm run build` makes the production bundle (not minified, no source map).
// `npm run watch` passes --mode development and gets a source map.
export default (_env, argv) => {
    const mode = argv.mode ?? 'production'
    const isDev = mode === 'development'
    return {
        mode,
        cache: false,
        devtool: isDev ? 'source-map' : false,
        target: 'node',
        entry: {
            index: path.resolve(__dirname, 'src/index.ts'),
        },
        output: {
            path: path.resolve(__dirname, 'dist'),
            filename: '[name].js',
            libraryTarget: 'umd',
            globalObject: 'this',
            publicPath: 'auto',
            // No stale file (an old source map, say) can reach a manual publish.
            clean: true,
        },
        optimization: {
            // Keeps stack traces in Tabby's log.txt and DevTools readable without a map.
            minimize: false,
        },
        resolve: {
            extensions: ['.ts', '.js'],
            modules: [path.resolve(__dirname, 'src'), 'node_modules'],
        },
        // Everything Tabby already provides at runtime stays external.
        externals: [
            /^@angular/,
            /^@ng-bootstrap/,
            /^rxjs/,
            /^tabby-/,
            /^russh/,
            'child_process',
            'crypto',
            'events',
            'fs',
            'os',
            'path',
            'string_decoder',
        ],
        module: {
            rules: [
                {
                    test: /\.(m?)js$/,
                    loader: 'babel-loader',
                    options: {
                        plugins: [
                            createEs2015LinkerPlugin({
                                linkerJitMode: true,
                                fileSystem: {
                                    resolve: path.resolve,
                                    exists: fs.existsSync,
                                    dirname: path.dirname,
                                    relative: path.relative,
                                    readFile: fs.readFileSync,
                                },
                            }),
                        ],
                        compact: false,
                        cacheDirectory: true,
                    },
                    resolve: {
                        fullySpecified: false,
                    },
                },
                {
                    test: /\.ts$/,
                    loader: '@ngtools/webpack',
                },
                {
                    test: /\.scss$/,
                    use: ['to-string-loader', 'css-loader', 'sass-loader'],
                },
                {
                    test: /\.svg$/,
                    use: ['svg-inline-loader'],
                },
            ],
        },
        plugins: [
            new AngularWebpackPlugin({
                tsconfig: path.resolve(__dirname, 'tsconfig.json'),
                jitMode: true,
            }),
            new webpack.DefinePlugin({ __TOMUX_VERSION__: JSON.stringify(version) }),
            new NoBundledPackagesPlugin(),
        ],
    }
}
