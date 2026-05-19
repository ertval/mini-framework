---
title: "feat(B): Router Unit Tests (hash-to-callback, normalization, programmatic navigation)"
---

# PR Implementation Report: B06

## 🎯 Summary

Closes ticket **B06** by adding criterion-grouped Vitest coverage to `tests/router.test.js`. The new tests explicitly verify each B06 acceptance criterion — **hash-to-callback mappings**, **URL normalization**, and **programmatic navigation** — and complete the router test surface for `createRouter` and `createRouterSignalSync` (RQ3, AQ16, AQ19).

Note: initial router tests were added incrementally across `B03`, `B04`, and `B05`. This PR adds the missing edge-case coverage (hash-without-leading-slash, multiple trailing slashes, bare `#//`, sequenced programmatic navigation, idempotent `stop()`, and start-after-stop) so each B06 criterion has dedicated, named tests. The retroactive-closure pattern mirrors the `A03` note already in the tracker.

## 🛠️ Key Changes

- **`tests/router.test.js`**: Added three new `describe` blocks — `router.js (B06: hash-to-callback mappings)`, `router.js (B06: URL normalization)`, and `router.js (B06: programmatic navigation)` — totaling 12 new tests with explicit assertions per acceptance criterion.
- **`tests/router.test.js`**: Added a `createRouterSignalSync` test confirming `router.start()` does not throw when the `map` omits the `/` fallback (defensive coverage for downstream consumers).
- **`docs/ticket-tracker.md`**: Flipped **B06** status to ✅ and added a retroactive-closure note explaining that initial test coverage was added across B03/B04/B05 and that this PR adds the final B06-specific gaps and formally closes the ticket.

## 💡 Technical Decisions

- **Group tests by acceptance criterion**: Each B06 criterion (hash-to-callback, normalization, programmatic navigation) lives in its own `describe` block, so an auditor or reviewer can read the test names and trace each B06 sub-requirement to concrete, named assertions without grepping the file.
- **Drive navigation through `assignHashAndEmitHashchange`**: `happy-dom` does not always emit `hashchange` for `location.hash = ...`. Reusing the file-local `assignHashAndEmitHashchange` helper keeps the new tests consistent with the existing suite and exercises the public hashchange listener path rather than reaching into the router's internals.
- **Programmatic navigation = `location.hash` writes**: The router intentionally has no `navigate(path)` API — the hash router model is "set the URL, react to the event". The B06 *programmatic navigation* tests therefore drive `location.hash` directly and assert (a) sequenced transitions dispatch the right handlers, (b) `stop()` halts dispatch, (c) `start()` after `stop()` resumes, and (d) `stop()` is idempotent.
- **Cover hash variants that exercise `normalizePath` branches**: New normalization tests cover `#active` (missing leading `/`), `#/active///` (multiple trailing slashes), and `#//` (bare double slash → `/`). Combined with existing trailing-slash tests, every branch of `normalizePath` and `normalizedPathFromLocationHash` is now hit by an explicit B06 test.
- **No source changes**: The ticket is test-only by design. `src/framework/router.js` already implements the required behavior (delivered in B03–B05); this PR only adds tests and the tracker update.

## 🧪 Verification Results

### Automated Tests

- [x] `bun test` passes — **150 / 150** tests pass (was 137; +13 new tests in `tests/router.test.js`).
- [x] `bun run lint` (Biome) passes — `Checked 32 files in 62ms. No fixes applied.`
- [x] Every B06 acceptance criterion is covered by an explicit, named test in `tests/router.test.js`.

### Manual Audit (against `docs/audit.md`)

- [x] **RQ3** — Routing system: covered by `B06: hash-to-callback mappings` and `B06: URL normalization` blocks.
- [x] **AQ16** — URL changes on Active/Completed: covered by `programmatic navigation keeps the signal store in sync via createRouterSignalSync` and the sequenced navigation test. End-to-end UI coverage lands with `C07` / `C14`.
- [x] **AQ19** — Good practices / quality baseline: router unit-test coverage strengthened; lint gate green; no runtime dependencies added.

## 📦 Artifacts

- **Test Output**: `bun test` → `150 pass, 0 fail` (router file: `31 pass, 0 fail, 67 expect() calls`).
- **Lint Output**: `bun run lint` → `Checked 32 files in 62ms. No fixes applied.`

---

### 🚀 Next Steps

- **C07**: Hash Synchronization — wire filter `<a>` clicks to `location.hash` and confirm browser back/forward updates the UI filter; the B06 tests provide the router-side guarantees this ticket depends on.
- **C14**: Integration Test Suite — exercise the full `Add → Toggle → Filter → Clear` flow in JSDOM, including URL transitions that B06 already covers at the unit level.
