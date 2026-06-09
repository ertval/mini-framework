---
title: "feat(B): optional microtask batching for signal updates (B08)"
---

# PR Implementation Report: B08

## 🎯 Summary

Added optional microtask batching via a new `batch()` API in the reactivity engine. When callers wrap multiple signal updates in `batch()`, effect notifications are deferred to a single `queueMicrotask` flush, coalescing duplicate effect runs into one DOM commit phase. Default behavior outside `batch()` remains synchronous, preserving all existing tests and TodoMVC flows.

## 🛠️ Key Changes

- **`src/framework/store.js`**: Introduced `batch(fn)` with nested-depth tracking, a deduplicated effect queue, and `queueMicrotask`-scheduled flush. Signal setters still apply values synchronously; only subscriber notifications are deferred.
- **`src/framework/index.js`**: Exported `batch` from the framework barrel.
- **`tests/store.test.js`**: Added nine B08 tests covering sync default behavior, microtask deferral, coalescing, nested batches, store integration, and reactive DOM binding commit.

## 💡 Technical Decisions

- **Opt-in via `batch()` wrapper**: Batching is never enabled globally, so existing synchronous reactivity semantics and convergence tests (conditional writes in effects) stay unchanged unless callers explicitly opt in.
- **Set-based coalescing**: Each effect runner is queued at most once per microtask flush, even when multiple signals it depends on change inside the same batch — this is the core DOM commit optimization.
- **Native `queueMicrotask`**: Uses the platform microtask queue (AQ24 asynchronicity) rather than timers, keeping commits aligned with the browser event loop without adding dependencies.

## 🧪 Verification Results

### Automated Tests

- [x] `bun test` passes (165 tests, including 9 new B08 batching tests).
- [x] `bun run lint` (Biome) passes.
- [x] Coverage for new logic is ≥ 100% (all batch branches exercised in `tests/store.test.js`).

### Manual Audit (against `docs/audit.md`)

- [x] **AQ23**: Bonus efficient runtime behavior — multiple signal writes inside `batch()` produce one effect/DOM update per subscriber instead of one per write.
- [x] **AQ24**: Bonus asynchronicity usage — `queueMicrotask` defers the commit phase while keeping value reads synchronous.
- [x] **RQ12 / AQ1**: No prohibited frameworks; zero runtime dependencies added.

## 📦 Artifacts

- **Test Output**: `bun test` — 165 pass, 0 fail.
- **Lint Output**: `bun run lint` — 33 files checked, no issues.

---

### 🚀 Next Steps

- **A11**: Performance hot-path optimizations (listener cleanup, large-list repaint minimization).
- **D14**: Collect bonus-gate evidence tying B08 batching to measurable performance deltas.
