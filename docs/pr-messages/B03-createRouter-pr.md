---
title: "feat(B): createRouter hash router core (B03)"
---

# PR Implementation Report: B03

## 🎯 Summary

Implemented `createRouter` in `src/framework/router.js`: a zero-dependency hash router that reads the path after `#`, maps it to user-supplied callbacks (as in `docs/SDS.md` §2.6), runs the matching handler on `router.start()`, and re-dispatches on `hashchange`. This satisfies **RQ3** (routing system) and PRD **RTR-1** / **RTR-2**. Unknown paths are ignored until **B05** (fallbacks/normalization); programmatic `navigate` remains **B06** / **RTR-3** scope.

## 🛠️ Key Changes

- **src/framework/router.js**: `createRouter(routes)` validates `routes`, exposes `start()` (initial dispatch + `hashchange` listener, idempotent) and `stop()` for teardown/tests.
- **tests/router.test.js**: Coverage for initial hash, `#` / empty → `/`, `hashchange` dispatch, unknown paths, idempotent `start`, and invalid `routes`.

## 💡 Technical Decisions

- **Path keys match hash path only**: Route object keys are the path string after `#` (e.g. `'/active'` for `#/active`), aligned with `docs/SDS.md` and `docs/FRAMEWORK.md` examples.
- **`stop()` on the instance**: Not required by the ticket text but avoids leaking listeners in Vitest and mirrors lifecycle ergonomics; it is not emphasized in end-user docs beyond JSDoc.

## 🧪 Verification Results

### Automated Tests

- [x] `bun test` passes (including new tests for this feature).
- [x] `bun run lint` (Biome) passes.
- [x] New router behavior covered by `tests/router.test.js` (B06 will add normalization/navigation breadth).

### Manual Audit (against `docs/audit.md`)

- [ ] AQ6–AQ18: Not applicable to this ticket (TodoMVC + URL audit land in later tickets).
- [x] AQ1 / RQ12: No new runtime dependencies; no prohibited frameworks.

## 📦 Artifacts

- **Test / lint**: Run locally: `bun test`, `bun run lint` (pass).

---

### 🚀 Next Steps

- **B04**: Router signal sync.
- **B05**: Unknown-hash fallback and trailing-slash normalization.
- **B06**: Full router unit suite (navigate, normalization edge cases).
