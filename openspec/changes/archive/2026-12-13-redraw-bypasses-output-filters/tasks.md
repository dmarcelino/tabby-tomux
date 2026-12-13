# Tasks

## 1. Test harness

- [x] 1.1 Extend the `BaseSession` mock in `src/paneSession.spec.ts` and `src/shortPane.spec.ts` to model both paths: `emitOutput` records into a "filtered" log, the protected `output` / `binaryOutput` subjects record into a "direct" log, `releaseInitialDataBuffer()` exists, and a combined log keeps the order of both (what the screen gets). Point existing tests that read `emitted` at the combined log, and release the session where they start it, as the tab does. Verify the existing tests still pass before any production change, except those that depend on the NUL break

## 2. Redraws skip the middleware chain

- [x] 2.1 Add failing `paneSession.spec.ts` tests, one per scenario of "Redrawn history does not start file transfers": a reconnected tab with a `tsz` download in its history sends the marker line unchanged and only on the direct path; an adopted window's redraw goes entirely to the direct path and none of it to `emitOutput`; a `%output` marker after the redraw goes through `emitOutput` unchanged; output printed after the capture, before release, comes after the redraw, each once
- [x] 2.2 In `src/paneSession.ts`, send `redraw` entries' pieces to `output` / `binaryOutput` directly, with a comment that this mirrors `BaseSession`'s handling of `outputToTerminal$` (design decisions 1 and 2). Keep `splitOutput` for both paths
- [x] 2.3 In `src/paneSession.ts`, queue all pieces in order until `releaseInitialDataBuffer()`, override it to call `super` first and then replay the queue on each piece's own path (design decision 3). Verify the tests from 2.1 pass

## 3. Remove the trzsz-specific code

- [x] 3.1 Remove `TRZSZ_START`, `TRZSZ_START_BROKEN` and the replacement in `capturedText` from `src/paneRedraw.ts` (design decision 4). Remove the trzsz test in `src/paneRedraw.spec.ts` and the old NUL test in `src/paneSession.spec.ts` (replaced by 2.1). Verify with `npm test` that nothing else references them

## 4. Docs

- [x] 4.1 Add to the Limitations in `README.md` and `site/content/index.html`: a redrawn tab shows the pane's history as tmux keeps it, including the raw text of earlier file transfers such as trzsz's, and Tabby plugins that change or hide output don't act on a redraw. Verify with `npm run site` and `npm test` (`site/site.spec.ts`)

## 5. Checks

- [x] 5.1 Run `npm run typecheck`, `npm test`, `npm run build` and `npm run check:package` and verify they pass with no new build warnings; run `openspec validate redraw-bypasses-output-filters --strict` and verify it passes
- [x] 5.2 In a running Tabby with tabby-trzsz, against a real tmux: reconnect and restart-restore a tab whose pane history has a `tsz` download (no freeze, typing works, marker line drawn as printed), run `tsz` afterwards (file saved), restore a pane with a long history (no `zmodem detection error` in `log.txt`), and print output while a tab adopts its window (redraw first, then the new output, nothing twice). Record the results in `doc/TESTING.md`, or say which could not be run
