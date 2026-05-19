---
title: "feat(B): Router Unit Tests (hash-to-callback, normalization, programmatic navigation)"
---

# PR Implementation Report: B06

## 🎯 Summary

Closes ticket **B06** by adding criterion-grouped Vitest coverage to `tests/router.test.js`. The new tests explicitly verify each B06 acceptance criterion — **hash-to-callback mappings**, **URL normalization**, and **programmatic navigation** — and complete the router test surface for `createRouter` and `createRouterSignalSync` (RQ3, AQ16, AQ19).

Note: initial router tests were added incrementally across `B03`, `B04`, and `B05`. This PR adds the missing edge-case coverage (hash-without-leading-slash, multiple trailing slashes, bare `#//`, sequenced programmatic navigation, idempotent `stop()`, and start-after-stop) so each B06 criterion has dedicated, named tests. The retroactive-closure pattern mirrors the `A03` note already in the tracker.

## 🛠️ Key Changes

- **`tests/router.test.js`**: Added three new `describe` blocks — `router.js (B06: hash-to-callback mappings)`, `router.js (B06: URL normalization)`, and `router.js (B06: programmatic navigation)` — totaling 11 new tests with explicit assertions per acceptance criterion. Every B06 test lives under a B06-named block.
- **`src/framework/router.js`**: Strengthened the `createRouter` JSDoc to explicitly state the nullary callback contract (`route handlers are invoked with no arguments`); the test asserting this behavior now points at a documented invariant.
- **`docs/ticket-tracker.md`**: Flipped **B06** status to ✅ and added a retroactive-closure note explaining that initial test coverage was added across B03/B04/B05 and that this PR adds the final B06-specific gaps and formally closes the ticket.

## 💡 Technical Decisions

- **Group tests by acceptance criterion**: Each B06 criterion (hash-to-callback, normalization, programmatic navigation) lives in its own `describe` block, so an auditor or reviewer can read the test names and trace each B06 sub-requirement to concrete, named assertions without grepping the file.
- **Drive navigation through `assignHashAndEmitHashchange`**: `happy-dom` does not always emit `hashchange` for `location.hash = ...`. Reusing the file-local `assignHashAndEmitHashchange` helper keeps the new tests consistent with the existing suite and exercises the public hashchange listener path rather than reaching into the router's internals.
- **Programmatic navigation = `location.hash` writes**: The router intentionally has no `navigate(path)` API — the hash router model is "set the URL, react to the event". The B06 *programmatic navigation* tests therefore drive `location.hash` directly and assert (a) sequenced transitions dispatch the right handlers, (b) `stop()` halts dispatch, (c) `start()` after `stop()` resumes, and (d) `stop()` is idempotent.
- **Cover hash variants that exercise `normalizePath` branches**: New normalization tests cover `#active` (missing leading `/`), `#/active///` (multiple trailing slashes), and `#//` (bare double slash → `/`). Combined with existing trailing-slash tests, every branch of `normalizePath` and `normalizedPathFromLocationHash` is now hit by an explicit B06 test.
- **Minimal source change to document a contract under test**: One non-test edit — a JSDoc clarification on `createRouter` stating that route handlers are invoked with no arguments. Added so the *callbacks are nullary* B06 test asserts a documented invariant rather than an undocumented one. No runtime behavior changes.

## 🔁 Review Round 1 (applied)

Addressed the four review nits before merge:

- **Duplication**: Removed the B06 test `ignores programmatic navigation after stop() (no dispatch)` — it was strictly weaker than the pre-existing `stop removes the hashchange listener (subsequent hashchange does not dispatch)` test. The other flagged pairs were intentionally retained: `dispatches each registered path to its own callback` exercises a 4-step sequence across three routes (the pre-existing test exercises a 2-step root→active flow), and `strips multiple trailing slashes` extends the existing trailing-slash test with the `///` case rather than duplicating it. The remaining overlap is intentional for audit traceability and is now smaller.
- **Misplaced test**: Moved `starts without throwing when map omits the "/" fallback` out of the `createRouterSignalSync` block and into `router.js (B06: hash-to-callback mappings)`, reframed as `resolves a registered path even when the route map omits the "/" fallback`. Every B06 test now lives under a B06-named describe block.
- **Stale helper comment**: Generalized the `assignHashAndEmitHashchange` helper's comment to "Some DOM test environments may not emit `hashchange` when `location.hash` is assigned; real browsers do." — no longer mentions a specific implementation, robust to jsdom/happy-dom swaps.
- **Undocumented nullary contract**: Added an explicit JSDoc note to `createRouter` in `src/framework/router.js` documenting that handlers are invoked with no arguments. The B06 `callbacks are nullary` test now backs a public, documented invariant.

## 🧪 Verification Results

### Automated Tests

- [x] `bun test` passes — **149 / 149** tests pass (was 137; +12 net new tests in `tests/router.test.js` after consolidating one duplicate per review).
- [x] `bun run lint` (Biome) passes — `Checked 32 files in 104ms. No fixes applied.`
- [x] Every B06 acceptance criterion is covered by an explicit, named test in `tests/router.test.js`, and every B06-added test lives under a `router.js (B06: …)` describe block.

### Manual Audit (against `docs/audit.md`)

- [x] **RQ3** — Routing system: covered by `B06: hash-to-callback mappings` and `B06: URL normalization` blocks.
- [x] **AQ16** — URL changes on Active/Completed: covered by `programmatic navigation keeps the signal store in sync via createRouterSignalSync` and the sequenced navigation test. End-to-end UI coverage lands with `C07` / `C14`.
- [x] **AQ19** — Good practices / quality baseline: router unit-test coverage strengthened; lint gate green; no runtime dependencies added.

## 📦 Artifacts

- **Test Output**: `bun test` → `149 pass, 0 fail` (router file: `30 pass, 0 fail, 66 expect() calls`).
- **Lint Output**: `bun run lint` → `Checked 32 files in 104ms. No fixes applied.`

---

### 🚀 Next Steps

- **C07**: Hash Synchronization — wire filter `<a>` clicks to `location.hash` and confirm browser back/forward updates the UI filter; the B06 tests provide the router-side guarantees this ticket depends on.
- **C14**: Integration Test Suite — exercise the full `Add → Toggle → Filter → Clear` flow in JSDOM, including URL transitions that B06 already covers at the unit level.
