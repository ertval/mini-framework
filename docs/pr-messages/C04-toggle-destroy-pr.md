---
title: "feat(C): Toggle & Destroy"
---

# PR Implementation Report: C04
<!-- Filename: docs/pr-messages/C04-toggle-destroy-pr.md -->

## 🎯 Summary
Implemented the TodoMVC toggle and destroy behavior required by C04. Rendered todo
rows now use declarative framework event bindings so checking `.toggle` updates
the todo completion state, and clicking `.destroy` removes the matching todo
from the signal-backed store.

## 🛠️ Key Changes
- **src/todoapp/components/TodoItem.js**: Added a focused `TodoItem` renderer for the official TodoMVC row structure.
- **src/todoapp/components/TodoItem.js**: Wired `.toggle` through declarative `onChange` to call `toggleTodo(todo.id)`.
- **src/todoapp/components/TodoItem.js**: Wired `.destroy` through declarative `onClick` to call `removeTodo(todo.id)`.
- **src/todoapp/components/MainSection.js**: Reused `TodoItem` when rendering `todoStore.todos()` into the stable `.todo-list` container.
- **tests/todoToggleDestroy.test.js**: Added focused C04 tests for required controls, check/uncheck behavior, completed class updates, and destroy removal.

## 💡 Technical Decisions
- **Scoped Todo Item Component**: Moved row rendering into `TodoItem` so C04 behavior lives with the controls it affects, without changing framework core APIs.
- **Declarative Event Binding**: Used `onChange` and `onClick` attributes through `createElement`, preserving the project rule that TodoMVC app code should not use raw `addEventListener`.
- **Stable ID Actions**: Passed todo IDs into store actions instead of relying on array positions, because positions can change after deletion and later filtering.
- **C04 Boundary Preserved**: Left toggle-all, footer/counter visibility, filters, clear completed, and edit behavior for their later tickets.
- **Seeded State Tests**: C04 tests seed `todoStore` directly so they verify toggle/destroy behavior without depending on C03 input submission.

## 🧪 Verification Results

### Automated Tests
- [x] `bun test` passes (including new tests for this feature).
- [x] `bun run lint` (Biome) passes.
- [x] Coverage for new C04 toggle/destroy logic is covered by focused integration tests.

### Manual Audit (against `docs/audit.md`)
- [x] AQ10: Check/uncheck works through `.toggle`; the todo completion state and `.completed` class update.
- [x] AQ11: Remove todo works through `.destroy`; the matching todo is removed from state and the visible list.
- [x] AQ12-AQ18: Not applicable to C04; filters, clear completed, counter, and edit behavior are later tickets.

## 📦 Artifacts
- **Test Output**: `bun test` passed with 111 tests across 10 files.
- **Lint Output**: `bun run lint` passed with Biome checking 30 files.

---

### 🚀 Next Steps
Continue with C05 to implement reactive `.footer` visibility and `.todo-count` updates.
