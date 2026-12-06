# Tasks

## 1. Redraws don't start transfers

- [x] 1.1 Add failing tests: `paneRedraw.spec.ts` checks that `renderCapture` breaks up `::TRZSZ:TRANSFER:` in the history and the alternate screen, and that xterm.js shows the same cells as for the unchanged text; `paneSession.spec.ts` checks that an adopted window's marker doesn't reach Tabby whole and that a marker in later `%output` does
- [x] 1.2 In `src/paneRedraw.ts`, insert NUL after `::TRZSZ` in each captured text (design decision 1). Verify the tests from 1.1 pass

- [x] 1.3 Extend the `paneRedraw.spec.ts` test: compare every cell (text, colours, cursor) of both screens after the program exits, and add a captured marker whose `::TRZSZ` ends at the right margin. Verify with `npm test`

## 2. Bounded output pieces

- [x] 2.1 Add a failing `paneSession.spec.ts` test: adopting a window with 2,000 long lines emits pieces of at most 16 KiB, the history split only at line ends, joining to the whole redraw
- [x] 2.2 In `src/paneSession.ts`, split `emitText` output at line ends into pieces of at most 16 KiB (design decision 2). Verify the test from 2.1 passes
- [x] 2.3 Add a failing `paneSession.spec.ts` test: adopting a window whose history has one 300 KB line with multi-byte characters emits pieces of at most 16 KiB, each valid UTF-8, joining to the whole redraw. Then split such lines at a character boundary, encoding the output once and passing output under 16 KiB on as one buffer (design decision 2). Verify the test passes

## 3. Checks

- [x] 3.1 Run `npm run typecheck`, `npm test`, `npm run build` and `npm run check:package` and verify they pass with no new build warnings; run `openspec validate redraw-without-transfer-starts --strict` and verify it passes
- [ ] 3.2 In a running Tabby with tabby-trzsz, against a real tmux: reconnect a tab whose pane history has a `tsz` download (no freeze, typing works), run `tsz` afterwards (file saved), and restore a pane with a long history (no `zmodem detection error` in `log.txt`). Record the results in `doc/TESTING.md`, or say which could not be run
