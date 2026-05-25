---
title: "feat(C): Double-Click Edit Entry"
---

# PR Implementation Report: C09
<!-- Filename: docs/pr-messages/C09-double-click-edit-pr.md -->

## 🎯 Summary
Implemented the C09 double-click edit entry for TodoMVC. Double-clicking a todo
`<label>` now flips the row into edit mode: the `<li>` gains the `.editing`
class, the `.edit` input is seeded with the current todo text and immediately
focused, and subsequent unrelated store updates no longer clobber the user's
pending input. Commit (C10) and cancel (C11) remain out of scope for this PR.

## 🛠️ Key Changes
- **src/todoapp/store.js**: Added an `editingId` signal plus `setEditingId` setter — UI-only state kept outside `todoStore` since it is not persisted TodoMVC data.
- **src/todoapp/components/TodoItem.js**: Wired the `<label>` through declarative `onDblClick` so double-click sets `editingId` to the row's stable ID.
- **src/todoapp/components/MainSection.js**: Read `editingId()` inside the list effect; the keyed list sync now applies both `completed` and `editing` classes, leaves `.edit.value` untouched while a row is in edit mode, and focuses `.edit` on the transition into edit mode.
- **tests/todoDoubleClickEdit.test.js**: New focused C09 test file covering class application, focus delivery, value seeding, completed+editing co-existence, pending-edit preservation, and edit-target migration between rows.

## 💡 Technical Decisions
- **Edit State Outside `todoStore`**: `editingId` is a free-standing signal because edit mode is transient UI state. Putting it in `todoStore` would have polluted the persistable data shape and forced extra resets in every flow test.
- **Stable IDs Over Indices**: Edit targeting uses the same numeric ID space as `toggleTodo` and `removeTodo`, so filter switches and deletions cannot leave the edit cursor pointing at the wrong row.
- **Declarative `onDblClick`**: Used the framework's existing `on*` prop mapping (`onDblClick` → `dblclick`) instead of touching `addEventListener` directly, preserving the project rule that TodoMVC app code uses declarative bindings.
- **Reactive Sync, Imperative Focus**: Class and value updates flow through the existing keyed list effect so they re-apply correctly on filter switches and re-renders; focus is fired only on the `previousEditingId → currentEditingId` transition so unrelated re-runs don't steal focus or re-select text.
- **Pending Value Preservation**: While `isEditing` is true, `updateTodoItem` skips writing `.edit.value`. The native `<input>` already reflects user typing, and skipping the write means adding another todo (or toggling one) cannot erase the in-progress edit text.

## 🧪 Verification Results

### Automated Tests
- [x] `bun test` passes (192 tests across 15 files, including 6 new C09 tests).
- [x] `bun run lint` (Biome) passes with 37 files checked.
- [x] Coverage for new C09 logic is exercised end-to-end via the new test file.

### Manual Audit (against `docs/audit.md`)
- [x] AQ18 (entry path): Double-click on a `<label>` enters edit mode; `.editing` class lands on the `<li>`, `.edit` is focused, and the input value reflects the committed todo text.
- [x] AQ18 (commit/cancel): Out of scope for C09 — covered by C10 / C11.

## 📦 Artifacts
- **Test Output**: `bun run test` → `Test Files 15 passed (15)`, `Tests 192 passed (192)`.
- **Lint Output**: `bun run lint` → `Checked 37 files`, no errors.

---

### 🚀 Next Steps
C10 wires `Enter` / blur to commit the trimmed value (deleting on empty) and clear
the `.editing` class. C11 follows with `Escape` to cancel without writing back.
