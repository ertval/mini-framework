---
title: "feat(C): C10/C11 complete the TodoMVC edit lifecycle (commit on Enter/blur, cancel on Escape)"
---

# PR Implementation Report: C10 / C11

<!-- Filename: docs/pr-messages/C10-C11-edit-commit-and-cancel-pr.md -->

## 🎯 Summary

Closes the two edit-mode tickets that C09 left open. **C10** wires the
`.edit` input's `onKeyDown` (Enter) and `onBlur` to a new `editTodo(id, text)`
store action that trims the value and **deletes the todo when the trimmed text
is empty**. **C11** wires `Escape` to exit edit mode without writing anything to
the store. Together they complete the audit's last Functional question, AQ18
("If you double click a to-do element on the list can you edit that element?"),
which was previously annotated `❌ not implemented` in the tracker despite C09
having shipped the entry path.

The new action is `src/todoapp/store.js:105`. The store stays the single source
of truth: no handler in `TodoItem.js` mutates the DOM. `MainSection`'s
reactive list sync observes both the todos signal and `editingId`, so dropping
`.editing` and rewriting the label happens in one place and survives filter
changes and unrelated re-renders.

## 🛠️ Key Changes

- **`src/todoapp/store.js`**: new `editTodo(id, text)` action. Trims
  (`:110`), routes blank-after-trim to `removeTodo(id)` (`:112-113`), otherwise
  maps the matching todo to a new object with the trimmed text (`:118-131`).
  Returns a discriminated outcome — `{ removed: true, id }`,
  `{ removed: false, id, text }`, or `null` when `id` is unknown or `text` is
  not a string.
- **`src/todoapp/components/TodoItem.js`**:
  - `handleEditKeyDown(event, id, input)` (`:89`) — guards on
    `editingId() !== id` (`:90`), then routes `Enter` to commit (`:94-97`) and
    `Escape` to cancel (`:100-104`).
  - `handleEditCommit(id, rawValue)` (`:55`) — `editTodo` then
    `setEditingId(null)`.
  - `handleEditCancel()` (`:73`) — `setEditingId(null)` and **nothing else**.
  - `onBlur` (`:142-146`) — commits only when `editingId() === todo.id`.
  - Both bindings attached at `:141` and `:142`.
- **`tests/todoEditCommit.test.js`** _(new)_: 10 tests.
- **`tests/todoEditCancel.test.js`** _(new)_: 7 tests.
- **`tests/todoStore.test.js`**: 10 new tests under
  `todoapp/store.js editTodo contract (C10/C11)`, covering the return contract,
  the ID/`completed`-preservation guarantees, the delete-on-blank branch, and
  the non-string rejection.
- **`docs/ticket-tracker.md`**: C10 and C11 flipped ⬜ → ✅.

## 💡 Technical Decisions

- **`editTodo` is a store action, not a component helper.** The ticket wording
  says "save trimmed value… if empty after trimming, remove the todo entirely".
  Putting that rule in a component would mean two components could drift. The
  store owns the rule, which is also what lets C11 prove it never ran.
- **`editTodo` rejects a non-string `text` rather than coercing it.** The
  obvious implementation is `String(text ?? '')` — which would treat an omitted
  or bad argument as blank input and **silently delete the user's todo**. The
  guard at `src/todoapp/store.js:106-108` returns `null` instead, so a caller
  bug costs a no-op rather than data. Covered by *rejects a non-string text
  without deleting the todo*. This is a deliberate divergence from the ticket's
  wording, which only specified the empty-string case.
- **Escape writes no DOM and no state.** `handleEditCancel` is one line. The
  `<label>` and `.edit` value are restored by `MainSection`'s existing
  `setEditingId(null)` transition — `updateTodoItem` stops skipping the
  `.edit` write once `isEditing` is false (`src/todoapp/components/MainSection.js:176`).
  Writing the value in the handler as well would be dead code overwritten on the
  same tick. This is why the cancel tests can assert the label is unchanged
  without the handler doing any work.
- **Both keydowns call `preventDefault()`.** Enter would otherwise submit
  anything inside a `<form>`, and Escape would let the browser's own
  behaviours fire. Verified by *suppresses the browser default on Enter but not
  on ordinary typing keys* and the Escape equivalent — which is why the test
  helpers dispatch `KeyboardEvent(..., { cancelable: true })`.
- **Escape also calls `stopPropagation()`.** A keydown that bubbles out of the
  `.edit` input reaches whatever the app has bound higher up. Covered by
  *stops the Escape keydown from bubbling to outer handlers*.
- **The blur after a commit is a no-op, by construction.** `handleEditCommit`
  sets `editingId` to `null`, and both the `onBlur` handler and
  `handleEditKeyDown` gate on `editingId() === todo.id`. The tests *does not
  double-write or resurrect the row when blur follows Enter* and *does not
  resurrect a todo deleted by a blank commit when blur follows* lock this in —
  both are cases where a naive implementation would double-fire.
- **The `.editing` class and label rewrite stay in `MainSection`, not in the
  handlers.** C09 established this split deliberately (see
  [`C09-double-click-edit-pr.md`](C09-double-click-edit-pr.md)): class
  application must survive a filter switch or an unrelated store write, and
  only the reconciler can guarantee that.

## 🧪 Verification Results

### Automated Tests

- [x] `bun run test` passes — **351 tests across 25 files, 0 failing**.
- [x] `bun run lint` (Biome) passes — `Checked 55 files … No fixes applied`.
- [x] `bun run build` passes — 19 modules, `12.25 kB` JS / `4.51 kB` gzipped.
- [x] 27 new tests: 10 in `todoEditCommit.test.js`, 7 in `todoEditCancel.test.js`,
  10 in `todoStore.test.js`.
- [x] Every branch of `editTodo` is covered: trimmed commit, blank commit
  (delete), whitespace-only commit (delete), delete of a completed todo, unknown
  ID, unknown ID with blank text, non-string text, neighbour/order preservation.

### Behaviour table (C10) — `tests/todoEditCommit.test.js`

All 10 `it(...)` titles, verbatim.

| Test title | Result |
|---|---:|
| *saves the trimmed text and leaves edit mode when Enter is pressed* | ✅ |
| *saves the text and leaves edit mode when the .edit input is blurred* | ✅ |
| *removes the todo when the committed text is empty after trimming* | ✅ |
| *removes the todo when a whitespace-only edit is blurred* | ✅ |
| *keeps the completed flag when an edit is committed* | ✅ |
| *does not double-write or resurrect the row when blur follows Enter* | ✅ |
| *does not resurrect a todo deleted by a blank commit when blur follows* | ✅ |
| *commits only the row that is actually in edit mode* | ✅ |
| *ignores non-Enter keys while editing* | ✅ |
| *suppresses the browser default on Enter but not on ordinary typing keys* | ✅ |

### Behaviour table (C11) — `tests/todoEditCancel.test.js`

All 7 `it(...)` titles, verbatim.

| Test title | Result |
|---|---:|
| *reverts the typed text and leaves edit mode when Escape is pressed* | ✅ |
| *does not commit the typed value when blur follows Escape* | ✅ |
| *does not delete the todo when Escape is pressed on a cleared input* | ✅ |
| *suppresses the browser default on Escape but not on ordinary typing keys* | ✅ |
| *ignores Escape pressed on a row that is not the editing row* | ✅ |
| *stops the Escape keydown from bubbling to outer handlers* | ✅ |
| *allows a later edit session to commit normally after a cancel* | ✅ |

### Manual Audit (against `docs/audit.md`)

| Audit ID | Question | Verdict | Proof |
|---|---|---|---|
| AQ18 | *"If you double click a to-do element on the list can you edit that element?"* ([audit.md:47](../audit.md)) | ✅ | `tests/todoDoubleClickEdit.test.js` (6) + `tests/todoEditCommit.test.js` (10) + `tests/todoEditCancel.test.js` (7) = **23 tests**. Walkthrough in [`docs/AUDIT-READINESS.md`](../AUDIT-READINESS.md) §2 AQ18. |
| AQ6 / AQ7 | Structure unchanged | ✅ | `tests/todoStructure.test.js` — *gives every row the official .view toggle, label, destroy and .edit parts* |
| AQ19 | Good practices | ✅ | Zero runtime deps; Biome clean; store-owns-the-rule keeps the component free of state transitions. |

**Tracker correction.** `docs/ticket-tracker.md` §7 previously annotated AQ18
as `C09, C10, C11 (❌ not implemented)`. That marker has been removed and
replaced with the test names above.

## 📦 Artifacts

- **Walkthrough**: [`docs/AUDIT-READINESS.md`](../AUDIT-READINESS.md) §2, AQ18
- **Store action**: [`src/todoapp/store.js:105`](../../src/todoapp/store.js) — `editTodo`
- **Component wiring**: [`src/todoapp/components/TodoItem.js:89`](../../src/todoapp/components/TodoItem.js) — `handleEditKeyDown`
- **Commit tests**: [`tests/todoEditCommit.test.js`](../../tests/todoEditCommit.test.js)
- **Cancel tests**: [`tests/todoEditCancel.test.js`](../../tests/todoEditCancel.test.js)
- **Store contract tests**: [`tests/todoStore.test.js`](../../tests/todoStore.test.js)
- **Predecessor**: [`C09-double-click-edit-pr.md`](C09-double-click-edit-pr.md)

### Test output

```
 Test Files  25 passed (25)
      Tests  351 passed (351)
```

### Lint output

```
Checked 55 files in 75ms. No fixes applied.
```

---

### Known Limitations

- **Escape does not restore the browser's own selection or undo stack.** It
  only resets `editingId`; the `<label>` text and `.edit` value are rewritten by
  the reconciler. The rendered result matches TodoMVC, but this is a
  store-driven restore, not a native cancel.
- **Only one row can be in edit mode at a time.** That is the TodoMVC
  behaviour and the `editingId` signal is a single value, but it means a
  double-click on a second row silently abandons the first row's pending text
  (reverted, not committed). Covered by *moves the .editing class when a
  different row is double-clicked*.
- **The non-string `text` rejection is a divergence from the ticket text.** The
  ticket only specified the empty-string case. A caller passing `undefined`
  expecting a delete gets a no-op. That is the intended trade (a caller bug
  should not destroy data) and it is documented in the JSDoc at
  `src/todoapp/store.js:96-100`.
- **There is no test for `editTodo` called with a `text` that is a String
  object** (`new String('x')`). `typeof` rejects it, which is correct for this
  contract, but the case is not asserted.

### 🚀 Next Steps

- **C12** (CSS & classes audit) — vendoring `todomvc-app-css` is what makes the
  `.editing` / `.view` swap actually visible; the commit/cancel logic is
  invisible without it.
- **C14** — a single cross-flow suite should exercise add → double-click →
  commit → cancel in one scenario. Today the three legs are proven by three
  separate files.
- Gate **G3** sign-off depends on the `docs/AUDIT-READINESS.md` walkthrough,
  now written.
