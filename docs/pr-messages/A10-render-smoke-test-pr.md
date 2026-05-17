---
title: "feat(tests): A10 render smoke test — no bulk DOM-string mutation"
---

# PR Implementation Report: A10

## 🎯 Summary

Implements the A10 render smoke test proving that bulk DOM-string mutation APIs (`innerHTML`, `outerHTML`, `insertAdjacentHTML`) are never used in the framework or the TodoMVC application, and that reactive updates surgically mutate existing DOM nodes rather than destroying and recreating them. The test suite combines static source analysis with runtime structural proofs of node identity.

## 🛠️ Key Changes

- **`tests/renderSmoke.test.js`** _(new)_: 12 tests across two describe blocks — static source scan and runtime structural verification.
- **`docs/ticket-tracker.md`**: A10 marked ✅ Done.

## 💡 Technical Decisions

- **Static scan over runtime innerHTML spy**: `vi.spyOn(Element.prototype, 'innerHTML', 'set')` is not supported for accessor properties in the test environment. The static scan (`readFileSync` + `String.prototype.includes`) is simpler and stronger — it proves the property is never *referenced* in source, not just that it wasn't called in one test run.
- **Cover all bulk-string mutation paths, not just `innerHTML`**: The spirit of RQ1 ("surgical DOM updates, no VDOM") extends to `outerHTML` (replaces the whole element) and `insertAdjacentHTML` (bulk HTML parsing). The scan checks all three patterns.
- **Node identity as the runtime proof**: If `innerHTML` were used for reactive text updates, the text node would be destroyed and replaced by a brand-new one. Asserting `el.childNodes[0] === originalTextNode` (same object reference before and after a signal update) makes this provable without any mocking infrastructure — and it generalises to attribute updates too: an existing child element placed inside before the update must still be the same reference after.
- **Repeated-update test**: A single update could happen to leave the node alone by coincidence; updating the signal five times in a row and asserting the same text node survives each is stronger evidence of stable surgical mutation.
- **Cover every attribute path**: `className`, `style`, and boolean attributes (`disabled`) each go through different branches in `setNonEventAttribute`. All three are exercised under reactive bindings to prove every branch preserves children.
- **Surgical guarantee under empty values, subtree depth, and shared signals**: Three additional tests prove the property holds beyond the trivial cases — a reactive text node reuses itself when the signal returns `null`/`false`/`undefined` (no destructive "empty" removal); an update on a deeply nested reactive child leaves every ancestor element reference identical (updates do not ripple to parent recreation); and a single signal driving three bindings (className, id, and text) on one element with a static child updates every target while preserving the static child's reference (dependency tracking does not introduce destructive side effects).
- **Both `src/framework/` and `src/todoapp/` scanned**: TodoMVC components must also use `createElement`, not raw bulk-HTML APIs.

## 🧪 Verification Results

### Automated Tests

- [x] `bun test` passes — 138/138 tests across 11 files. Zero regressions.
- [x] `bun run lint` (Biome) passes — 31 files checked, no fixes applied.
- [x] 12 new tests in `tests/renderSmoke.test.js`.

### Test Scenarios

| Scenario | Result |
|---|---:|
| No `innerHTML` / `outerHTML` / `insertAdjacentHTML` in `src/framework/**/*.js` | ✅ |
| No `innerHTML` / `outerHTML` / `insertAdjacentHTML` in `src/todoapp/**/*.js` | ✅ |
| Reactive text update mutates the existing text node in place (same object reference) | ✅ |
| Repeated reactive text updates keep reusing the same text node across 5 successive setter calls | ✅ |
| Reactive text update does not alter child node count | ✅ |
| Reactive `className` update leaves existing child nodes untouched | ✅ |
| Reactive `style` update leaves existing child nodes untouched | ✅ |
| Reactive boolean attribute (`disabled`) update leaves existing child nodes untouched across set, unset cycles | ✅ |
| Reactive text update to `null` / `false` / `undefined` reuses the same text node (just empties `nodeValue`) | ✅ |
| Reactive update on a nested child leaves every ancestor element reference intact | ✅ |
| A single signal driving multiple bindings (className + id + text) updates all targets surgically and preserves static child references | ✅ |
| Independent reactive bindings update only their own target without affecting siblings | ✅ |

### Manual Audit (against `docs/audit.md`)

- [x] RQ1 (Inversion of control): Framework owns the update loop — no `innerHTML`, `outerHTML`, or `insertAdjacentHTML` escape hatch exists in the codebase, and every reactive-update branch (text, className, style, boolean attribute) is proven surgical.
- [x] AQ19 (Good practices): Zero runtime deps, lint clean, zero regressions.

## 📦 Artifacts

- **Test output**: 138 pass, 0 fail
- **Lint output**: No fixes applied
- **Tests**: [`tests/renderSmoke.test.js`](../../tests/renderSmoke.test.js)

---

### 🚀 Next Steps

- **A09** (Core Unit Tests) — now the last unblocked A-track ticket before Sprint 3.
