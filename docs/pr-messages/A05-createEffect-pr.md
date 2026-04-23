---
title: "feat(store): A05 implement createEffect dependency tracker"
---

# PR Implementation Report: A05

## 🎯 Summary

Implements `createEffect(fn)` in `src/framework/store.js`. The effect runs immediately on creation and re-runs automatically whenever a signal it read during the last execution changes. Also includes three correctness improvements identified during manual testing: re-entrant guard, stale subscription cleanup, and a returned cleanup/unsubscribe function.

## 🛠️ Key Changes

- **`src/framework/store.js`**:
  - Replaced `createEffect` stub with full implementation
  - `createSignal` updated to register the signal's subscriber `Set` on the active effect (`_currentEffect.deps?.add(subscribers)`) enabling stale subscription cleanup
- **`tests/store.test.js`**: 8 new tests covering immediate execution, re-run on dependency change, no re-run for unread signals, nested effect isolation, outer context restoration, stale subscription clearing, circular guard, and cleanup unsubscribe.
- **`docs/ticket-tracker.md`**: A05 marked ✅ Done.

## 💡 Technical Decisions

- **Save/restore over a separate stack export**: Each `createEffect` call saves `_currentEffect` into a local `prev` variable and restores it in `try/finally`. Achieves correct nesting without a new exported API, and keeps A04's `_setCurrentEffect` test interface intact.
- **`running` guard (re-entrant protection)**: A per-effect `running` flag prevents stack overflow when an effect writes to a signal it also reads. The write-triggered re-run is silently skipped during the current execution — correct behaviour since effects should not write to their own dependencies.
- **Stale subscription cleanup via `effect.deps`**: Each effect tracks the subscriber `Sets` it has been added to. Before every re-run, it removes itself from all of them and re-subscribes only to signals actually read in that execution. This fixes dynamic dependency tracking (e.g. conditional signal reads).
- **Cleanup return value**: `createEffect` returns a `stop()` function that sets `active = false` and removes the effect from all subscriber sets. Required by A07 for reactive DOM node teardown.
- **Optional chaining on `_currentEffect.deps`**: A04 test helpers pass plain functions as mock effects (no `.deps` property). Using `?.` keeps those tests intact without modification.

## 🧪 Verification Results

### Automated Tests

- [x] `bun test` passes — 38/38 tests across 5 files.
- [x] `bun run lint` (Biome) passes — 15 files checked, no fixes applied.
- [x] 8 new tests in `tests/store.test.js`.

### Manual Verification

- [x] Basic reactivity: `0 → 1 → 2 → 12` on sequential `setCount` calls.
- [x] Nested effects: inner tracks `b`, outer tracks `a` — independently confirmed via `bun --eval`.
- [x] Stale subscriptions: after `setFlag(false)`, `setA` no longer re-triggers the effect.
- [x] Cleanup: effect fires exactly once after `stop()` is called, even when signals change.
- [x] Circular guard: unconditional `setCount(count() + 1)` inside effect does not crash.

### Manual Audit (against `docs/audit.md`)

- [x] RQ4 (State management implemented): `createEffect` satisfies STA-2. Combined with A04's `createSignal`, fine-grained reactive updates (STA-4) are fully operational.
- [x] AQ19 (Good practices): Pass — no runtime deps, no `console`, lint clean.

## 📦 Artifacts

- **Test output**: 38 pass, 0 fail
- **Lint output**: No fixes applied
- **Implementation**: [`src/framework/store.js`](../../src/framework/store.js)
- **Tests**: [`tests/store.test.js`](../../tests/store.test.js)

---

### 🚀 Next Steps

- **A06** (`createStore`) — wraps multiple signals into a single shared state object; unblocks C02 (TodoMVC store).
- **A07** (Reactive DOM Bindings) — extends `createElement` to accept signal-returning functions; uses the cleanup function returned here.
- **B03** (`createRouter`) — unblocked in parallel; no store dependency.
