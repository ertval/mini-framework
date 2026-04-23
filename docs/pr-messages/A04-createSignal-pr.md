---
title: "feat(store): A04 createSignal fine-grained reactive primitive"
---

# PR Implementation Report: A04

## 🎯 Summary

Implements `createSignal(initialValue)` in `src/framework/store.js` — the foundational reactive primitive for the framework. Returns a `[getter, setter]` tuple. The getter auto-subscribes the currently active effect (set by A05's `createEffect`) and the setter notifies all subscribers on change. Also stubs `createEffect` and `createStore` with explicit errors so downstream callers fail loudly until A05/A06 are merged.

## 🛠️ Key Changes

- **`src/framework/store.js`**: Implemented `createSignal`. Added module-level `_currentEffect` variable and exported `_setCurrentEffect` for use by `createEffect` (A05). Stubbed `createEffect` and `createStore` with `throw new Error`.
- **`tests/store.test.js`**: 8 new tests covering the full `createSignal` contract (return shape, initial value, value setter, functional setter, subscriber registration, deduplication, multi-subscriber).
- **`docs/ticket-tracker.md`**: A04 marked ✅ Done.

## 💡 Technical Decisions

- **`_setCurrentEffect` export**: `_currentEffect` is a module-level `let` — not directly exportable as a mutable binding. A named setter function (`_setCurrentEffect`) gives `createEffect` (A05, same file) a clean hook without exposing internals beyond what's needed. The underscore prefix signals it's internal/framework-use only per AGENTS.md conventions.
- **Spread subscribers before iterating**: `for (const fn of [...subscribers])` guards against re-entrant `set` calls modifying the Set during notification — same pattern used in EventBus after the B01 audit finding.
- **Functional setter support**: `typeof next === 'function' ? next(value) : next` matches the SDS §2.3 API contract and enables immutable update patterns (`setTodos(prev => [...prev, item])`).
- **Explicit stubs for A05/A06**: Rather than silent no-ops, `createEffect` and `createStore` throw immediately. This surfaces missing dependencies loudly rather than silently producing broken reactive behavior.

## 🧪 Verification Results

### Automated Tests

- [x] `bun test` passes — 29/29 tests across 5 files.
- [x] `bun run lint` (Biome) passes — 15 files checked, no fixes applied.
- [x] 8 new tests added in `tests/store.test.js` with 100% coverage of the `createSignal` API surface.

### Manual Audit (against `docs/audit.md`)

- [x] RQ4 (State management implemented): Partial pass — `createSignal` satisfies STA-1 and STA-4 (fine-grained, no full-tree rerender). STA-2 (`createEffect`) and STA-3 (`createStore`) remain for A05/A06.
- [x] AQ19 (Good practices): Pass — no runtime deps, no `console`, no `var`, lint clean.

## 📦 Artifacts

- **Test output**: 29 pass, 0 fail
- **Lint output**: No fixes applied
- **Implementation**: [`src/framework/store.js`](../../src/framework/store.js)
- **Tests**: [`tests/store.test.js`](../../tests/store.test.js)

---

### 🚀 Next Steps

- **A05** (`createEffect`) — uses `_setCurrentEffect` already in place; implements the dependency tracking loop.
- **A06** (`createStore`) — wraps multiple signals into a single object API.
- **B03** (`createRouter`) — unblocked in parallel; no store dependency.
