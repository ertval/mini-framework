---
title: "feat(app): A08 implement createApp bootstrapper (inversion of control)"
---

# PR Implementation Report: A08

## 🎯 Summary

Implements `createApp({ root, container })` in `src/framework/app.js` — the framework's inversion-of-control entry point. The framework calls the user-supplied `root()` function, mounts the returned element into `container`, and owns the full lifecycle: on `unmount()`, all reactive effects registered across the element subtree are stopped before the root is removed from the DOM. This closes the effect-cleanup gap left open by A07.

## 🛠️ Key Changes

- **`src/framework/app.js`** _(new)_:
  - `collectSubtreeEffects(element)` — recursively walks `element.children` to collect all `stop` functions registered via `getElementEffects` across the full component tree
  - `createApp({ root, container })` — validates inputs, calls `root()`, appends the result to `container`, returns `{ unmount() }` that stops all subtree effects and removes the root element; `unmount` is idempotent
- **`src/framework/index.js`**: added `export { createApp } from './app.js'`
- **`tests/app.test.js`** _(new)_: 14 tests across mounting, unmount, and input validation
- **`docs/ticket-tracker.md`**: A08 marked ✅ Done

## 💡 Technical Decisions

- **`root` is a function, not a class instance**: Consistent with the functional style of the rest of the framework (`createSignal`, `createEffect`, `createStore`). The SDS §2.4 shows `root: TodoApp` but given the absence of a Component base class, accepting a plain function returning a DOM Element is the correct minimal contract for A08.
- **Recursive `children` walk instead of `querySelectorAll('*')`**: `querySelectorAll` crashes on detached DOM trees in happy-dom (the test environment). Recursive `element.children` traversal is equivalent for collecting all descendant Elements and works correctly in both attached and detached trees.
- **`mounted` boolean guard for idempotent unmount**: Prevents double-removal and double-stop if `unmount()` is called more than once. Effects and DOM removal are safe to call only once.
- **Subtree effect collection uses `getElementEffects` from A07**: No new registry needed — A07 already stores `stop` functions per element in a `WeakMap`. `createApp` simply harvests them at unmount time, closing the lifecycle loop.
- **No `store` parameter**: The SDS example includes `store: globalStore` but the ticket scope is the bootstrapper contract only. Application state is accessible via closures; store injection is deferred to a future DX ticket if needed.

## 🧪 Verification Results

### Automated Tests

- [x] `bun test` passes — 92/92 tests across 7 files. Zero regressions.
- [x] `bun run lint` (Biome) passes — 18 files checked, no fixes applied.
- [x] 14 new tests in `tests/app.test.js`.

### Test Scenarios

| Scenario | Result |
|---|---:|
| Root element appended to container on `createApp` | ✅ |
| `createApp` returns object with `unmount` function | ✅ |
| Framework calls `root()` — user does not mount manually | ✅ |
| `unmount()` removes root element from container | ✅ |
| `unmount()` stops reactive **attr** effect on root element | ✅ |
| `unmount()` stops reactive **text child** effect on root element | ✅ |
| `unmount()` stops **all** effects when element has multiple reactive bindings | ✅ |
| `unmount()` stops reactive effects on child elements (depth 1) | ✅ |
| `unmount()` stops reactive effects on grandchild elements (depth 2+) | ✅ |
| `unmount()` is idempotent — second call is a no-op | ✅ |
| TypeError: `options` is null or non-object | ✅ |
| TypeError: `root` not a function | ✅ |
| TypeError: `container` not a DOM Element | ✅ |
| TypeError: `root()` returns non-Element | ✅ |

### Manual Audit (against `docs/audit.md`)

- [x] RQ1 (Inversion of control): Framework calls `root()` — user provides the setup function, framework owns the loop and lifecycle.
- [x] AQ19 (Good practices): Zero runtime deps, lint clean, zero regressions.

## 📦 Artifacts

- **Test output**: 92 pass, 0 fail
- **Lint output**: No fixes applied
- **Implementation**: [`src/framework/app.js`](../../src/framework/app.js)
- **Tests**: [`tests/app.test.js`](../../tests/app.test.js)

---

### Known Limitations

- **Recursive subtree traversal**: `collectSubtreeEffects` is recursive. For pathologically deep DOM trees it would stack overflow. TodoMVC depth (~6 levels) is well within safe bounds; an iterative approach can be substituted if needed for deeper component trees in future.
- **Effects from a failed `root()` call are orphaned**: If `root()` creates elements with reactive effects internally but returns a non-Element, those effects are leaked (they remain subscribed to their signals). This only occurs when the caller has a bug in their `root` function; the TypeError thrown immediately surfaces the problem.

### 🚀 Next Steps

- **A09** (Core Unit Tests) — now unblocked; A08 satisfies the final A-track dependency.
- **A10** (Render Smoke Test) — depends on A08 ✅; proves no `innerHTML` usage in the framework update path.
- **C01** (TodoMVC HTML Shell) — can now use `createApp` as its entry point.
