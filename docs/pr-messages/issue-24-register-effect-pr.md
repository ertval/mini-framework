---
title: "fix(dom): issue-24 expose registerEffect for app-level effects created outside createElement"
---

# PR Implementation Report: issue #24

## 🎯 Summary

Fixes a lifecycle leak where reactive effects created directly with `createEffect` outside of `createElement` were invisible to the framework's cleanup system. `createApp.unmount()` traverses the DOM subtree collecting effect stop functions, but only finds effects registered through `createElement`'s internal WeakMap. Any effect created imperatively in component setup code — such as `bindTodoList`'s list-rendering effect in `MainSection.js` — was orphaned on unmount and continued subscribing to signals indefinitely.

The fix promotes the internal `_registerElementEffect` helper to a public API, `registerEffect(element, stop)`, that component code can call after `createEffect` to tie an effect's lifetime to a DOM element.

## 🛠️ Key Changes

- **`src/framework/dom.js`**: Replaced private `_registerElementEffect` with exported `registerEffect(element, stop)`. Added input validation (TypeError for non-Element and non-function arguments). Updated the two internal call sites inside `applyReactiveChild` and the reactive attribute path to use the renamed function.
- **`src/framework/index.js`**: Added `registerEffect` and `getElementEffects` to the barrel export from `dom.js`.
- **`src/todoapp/components/MainSection.js`**: Updated `bindTodoList` to capture the stop function returned by `createEffect` and register it against `todoList` via `registerEffect`.
- **`tests/dom.test.js`**: 6 new tests covering `registerEffect` — registration, accumulation, coexistence with `createElement`-registered effects, unmount integration, and input validation.

## 💡 Technical Decisions

- **Promote, don't wrap**: The private `_registerElementEffect` was renamed to `registerEffect` in place rather than adding a public wrapper around it. A wrapper would duplicate the body for no benefit; the internal call sites (inside `createElement`) always pass valid arguments, so validation overhead is negligible.
- **Tie the effect to `todoList`, not a parent**: The list-rendering effect in `bindTodoList` is logically owned by the `<ul>` it operates on. Registering it against `todoList` means it gets collected when that element is walked during unmount — the same natural traversal that collects `createElement`-registered effects.
- **`getElementEffects` added to barrel export**: It was already used by `app.js` internally but not publicly exported. Exposing it alongside `registerEffect` makes the registration/inspection pair available for testing and for future framework consumers.

## 🧪 Verification Results

### Automated Tests

- [x] `bun test` passes — 115/115 tests across 9 files. Zero regressions.
- [x] `bun run lint` (Biome) passes — 28 files checked, no fixes applied.
- [x] 6 new tests in `tests/dom.test.js`.

### Test Scenarios

| Scenario | Result |
|---|---:|
| Stop registered via `registerEffect` is returned by `getElementEffects` | ✅ |
| Multiple stops accumulate on the same element | ✅ |
| Manual registration coexists with `createElement`-registered effects on the same element | ✅ |
| Effect registered via `registerEffect` is stopped by `createApp.unmount()` | ✅ |
| TypeError: element is not a DOM Element | ✅ |
| TypeError: stop is not a function | ✅ |

### Manual Audit (against `docs/audit.md`)

- [x] AQ19 (Good practices): Zero runtime deps, lint clean, zero regressions.

## 📦 Artifacts

- **Test output**: 115 pass, 0 fail
- **Lint output**: No fixes applied
- **Implementation**: [`src/framework/dom.js`](../../src/framework/dom.js)
- **App fix**: [`src/todoapp/components/MainSection.js`](../../src/todoapp/components/MainSection.js)
- **Tests**: [`tests/dom.test.js`](../../tests/dom.test.js)

---

### 🚀 Next Steps

- Any other component that calls `createEffect` outside of `createElement` should be audited and updated to use `registerEffect`. The C-track components added in C01–C03 are the first candidates.
