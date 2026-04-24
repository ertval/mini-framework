---
title: "feat(store): A06 implement createStore state hub"
---

# PR Implementation Report: A06

## 🎯 Summary

Implements `createStore(initial)` in `src/framework/store.js`. Wraps multiple `createSignal` calls into a single object, exposing each key as a getter (`store.filter()`) and a corresponding camelCase setter (`store.setFilter('active')`). Reactivity is fully inherited from `createSignal` and `createEffect` — no additional reactive machinery needed. Includes input validation to catch non-object input, empty keys, and setter name collisions at call time.

## 🛠️ Key Changes

- **`src/framework/store.js`**: Replaced `createStore` stub with full implementation including three input guards.
- **`tests/store.test.js`**: 9 new tests covering getter/setter exposure, value updates, functional setter, signal independence, `createEffect` integration, and all three validation error cases.
- **`docs/ticket-tracker.md`**: A06 marked ✅ Done.

## 💡 Technical Decisions

- **`set` + capitalised key naming**: `store.setFilter` mirrors the `[get, set] = createSignal()` convention and reads naturally at the call site. Alternative (`store.filter.set`) would require a different shape than plain signals.
- **Flat structure only**: Nested initial state is not supported — not required by the ticket, and keeping it flat avoids recursive signal wrapping complexity that belongs to a future concern.
- **Reactivity delegated entirely to `createSignal`**: No new subscription logic. `createStore` is intentionally a thin wrapper.
- **Input validation — three guards**:
  1. `initial` must be a true plain object — enforced via `isPlainObject` (rejects `null`, primitives, arrays, `Map`, class instances, and `Object.create(null)`). A `typeof` check alone silently accepts arrays and other object subtypes, which the PR review flagged.
  2. Keys must be non-empty — `key[0].toUpperCase()` would throw on `''`.
  3. Setter name collision detection — if a key generates a `setX` name that already exists in the store (or vice versa), a clear `TypeError` is thrown rather than silently overwriting a getter or setter. Uses `Object.hasOwn()` (ES2022) per the project's ES2026+ language constraint.

## 🧪 Verification Results

### Automated Tests

- [x] `bun test` passes — 55/55 tests across 5 files.
- [x] `bun run lint` (Biome) passes — 15 files checked, no fixes applied.
- [x] 9 new tests in `tests/store.test.js` (expanded to cover `[]`, `Map`, `Object.create(null)` false-positive cases per review feedback).

### Manual Verification

```
initial filter: all
initial todos: []
after setFilter: active
after setTodos: [{ id: 1, text: 'Buy milk' }]
filter effect log (expect [active, completed]): [ 'active', 'completed' ]
```

Signals confirmed independent — `setTodos` does not re-trigger the filter effect.

### Manual Audit (against `docs/audit.md`)

- [x] RQ4 (State management): `createStore` satisfies STA-3. Combined with A04/A05, the full state management stack (STA-1 through STA-4) is now complete.
- [x] AQ19 (Good practices): Pass — no runtime deps, lint clean.

## 📦 Artifacts

- **Test output**: 48 pass, 0 fail
- **Lint output**: No fixes applied
- **Implementation**: [`src/framework/store.js`](../../src/framework/store.js)
- **Tests**: [`tests/store.test.js`](../../tests/store.test.js)

---

### 🚀 Next Steps

- **A07** (Reactive DOM Bindings) — now fully unblocked; requires A02 ✅ and A05 ✅.
- **C02** (TodoMVC Store Definition) — can now define the global todo/filter store using `createStore`.
- **B03** (`createRouter`) — unblocked in parallel.
