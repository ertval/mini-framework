---
title: "feat(C): Store Definition"
---

# PR Implementation Report: C02
<!-- Filename: docs/pr-messages/C02-store-definition-pr.md -->

## 🎯 Summary
Implemented the TodoMVC store definition required by C02. The app now has shared `todos`
and `filter` state, plus the core todo mutation actions needed by later TodoMVC UI tickets.

## 🛠️ Key Changes
- **src/todoapp/store.js**: Added `todoStore` with `todos: []` and `filter: FILTERS.ALL`.
- **src/todoapp/store.js**: Added `FILTERS` constants for `all`, `active`, and `completed`.
- **src/todoapp/store.js**: Implemented `addTodo`, `removeTodo`, `toggleTodo`, `toggleAll`, and `clearCompleted`.
- **src/todoapp/store.js**: Made `removeTodo` and `toggleTodo` return booleans for found/updated outcomes.
- **src/todoapp/store.js**: Added `resetTodoIdsForTest` to keep tests deterministic around module-level ID state.
- **tests/todoStore.test.js**: Added focused C02 tests for initial state and every store action.

## 💡 Technical Decisions
- **Shared Signal Store**: Used the framework `createStore` helper so TodoMVC state follows the existing signal-based state pattern.
- **Immutable Todo Updates**: Actions return new arrays with `map`, `filter`, and spread syntax so signal subscribers receive fresh state values.
- **Store-Level Input Guard**: `addTodo` trims text and ignores blank input so the state layer remains valid even if a future UI caller forgets to sanitize input.
- **Stable Todo IDs**: Added a module-level numeric ID counter so later UI tickets can target todos consistently for toggle and remove behavior.
- **Explicit Action Outcomes**: `removeTodo` and `toggleTodo` return booleans so future UI logic can distinguish successful updates from missing IDs.
- **Test-Only ID Reset**: Exposed `resetTodoIdsForTest` with a deliberately narrow name to avoid making ID rewinding part of normal app behavior.

## 🧪 Verification Results

### Automated Tests
- [x] `bun test` passes (including new tests for this feature).
- [x] `bun run lint` (Biome) passes.
- [x] Coverage for new logic is ≥ 100%.

### Manual Audit (against `docs/audit.md`)
- [x] RQ6: TodoMVC store state and task mutation actions are implemented.
- [x] AQ8-AQ17: Not directly applicable in C02; these require later UI wiring tickets to expose the store behavior in the browser.

## 📦 Artifacts
- **Test Output**: `bun test` passed with 102 tests, including 10 focused C02 store tests.
- **Lint Output**: `bun run lint` passed with Biome checking 20 files.

---

### 🚀 Next Steps
Continue with C03 to wire the `.new-todo` input to `addTodo`.
