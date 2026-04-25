---
title: "feat(dom): A07 implement reactive DOM bindings"
---

# PR Implementation Report: A07

## 🎯 Summary

Extends `createElement` in `src/framework/dom.js` to support reactive function values for both attributes and children. When a function is passed as an attr value or child, a `createEffect` is established that surgically updates only the affected DOM property or text node when the underlying signal changes. Static attrs and children are unaffected — all existing behavior is preserved.

## 🛠️ Key Changes

- **`src/framework/dom.js`**:
  - Added `import { createEffect } from './store.js'`
  - Added `applyReactiveChild(element, childFn)` — creates a stable `Text` node and wraps `childFn` in a `createEffect` that updates `textNode.nodeValue` on signal change
  - Updated `processChildren` to detect function children and route them to `applyReactiveChild`
  - Updated attr loop in `createElement` to detect non-event function attrs and wrap in `createEffect(() => setNonEventAttribute(element, key, value()))`
  - Fixed `setNonEventAttribute`: coerces `null`/`false`/`undefined` to `''` for `className`; resets `style.cssText` before `Object.assign` to prevent property accumulation; calls `removeAttribute` instead of `setAttribute` when a non-style attr value is `null`, `false`, or `undefined`
  - Added module-level `WeakMap<Element, Array<() => void>>` (`_elementEffects`) to register `createEffect` stop functions per element; exported `getElementEffects(element)` for A08 teardown use
- **`tests/dom.test.js`**: 12 new tests (67 total) covering reactive text children, null/false/undefined child and attr handling, reactive className, reactive plain attributes, reactive boolean attribute toggle, reactive style full replacement, multiple independent bindings, static + reactive coexistence, `on*` handler exclusion, stop function registration via `getElementEffects`, and no-throw behavior after element removal.
- **`docs/ticket-tracker.md`**: A07 marked ✅ Done.

## 💡 Technical Decisions

- **Text node as anchor for reactive children**: A stable `Text` node is created once and its `nodeValue` is mutated in-place. This is fully surgical — no parent re-render, no sibling disruption.
- **`on*` exclusion from reactive attr handling**: The event handler branch runs first and `continue`s, so `onClick: fn` is never treated as a reactive attr. This prevents double-handling and preserves B02 behavior exactly.
- **Null/false/undefined → empty string for `className`; `removeAttribute` for other attrs**: Consistent with child coercion logic. Boolean HTML attributes (`disabled`, `readonly`, `checked`) correctly toggle off when value is falsy — `removeAttribute` is required because attribute presence determines state regardless of value.
- **`style.cssText = ''` before `Object.assign`**: Ensures the full style object is replaced on each reactive update. Without this, properties removed from the new object linger from the previous render.
- **`WeakMap` stop function registry**: Each `createEffect` call in `applyReactiveChild` and the reactive attr branch captures its `stop()` return value and registers it on the element via `_registerElementEffect`. `getElementEffects(element)` provides A08 with all stops to call during unmount, without coupling the registry to any lifecycle mechanism.
- **Reactive children restricted to primitive-returning functions**: Functions returning DOM nodes are not supported in A07. Node-swapping requires a more complex anchor/replace mechanism beyond this ticket's scope.

## 🧪 Verification Results

### Automated Tests

- [x] `bun test` passes — 67/67 tests across 5 files. Zero regressions.
- [x] `bun run lint` (Biome) passes — 15 files checked, no fixes applied.
- [x] 12 new tests added in `tests/dom.test.js`.

### Manual Verification

```
initial: Count: 0
after setCount(1): Count: 1
after setCount(5): Count: 5
initial class: (empty)
after setActive(true): active
static id: my-input
initial placeholder: hello
after setLabel(world): world
```

Static attrs (id) unaffected by reactive attr changes. Signals update only their bound DOM target.

### Manual Audit (against `docs/audit.md`)

- [x] RQ2 (DOM abstraction): Reactive bindings satisfy the surgical update requirement — no `innerHTML`, no full re-render.
- [x] RQ4 (State management): `createEffect` integration completes the signal → DOM update loop.
- [x] AQ19 (Good practices): No runtime deps, lint clean, zero regressions.
- [x] AQ21 (Bonus — easier DOM handling ergonomics): Reactive function children/attrs provide a declarative, ergonomic API for reactive UIs.

## 📦 Artifacts

- **Test output**: 67 pass, 0 fail
- **Lint output**: No fixes applied
- **Implementation**: [`src/framework/dom.js`](../../src/framework/dom.js)
- **Tests**: [`tests/dom.test.js`](../../tests/dom.test.js)

---

### 🚀 Next Steps

- **A08** (Inversion of Control / bootstrapper) — the next A-track ticket; requires A02 ✅ and A05 ✅. Must call `getElementEffects` during unmount to stop reactive effects.
- **C01** (TodoMVC HTML Shell) — now unblocked since A02 ✅, A03 ✅ are done.
- **B03** (`createRouter`) — still unblocked in parallel.

### Known Limitations

- **No effect teardown on DOM removal**: `getElementEffects(element)` exposes all stop functions for A08 to call, but teardown is not yet wired. Until A08 unmount is implemented, effects continue running on detached nodes (no crash; behavior is benign for low-churn UIs).
- **Reactive children must return primitives**: Function children returning DOM nodes are not handled — `nodeValue` assignment only works for text. Node-swapping support is a future enhancement.
