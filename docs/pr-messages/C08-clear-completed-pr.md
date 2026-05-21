---
title: "feat(C): implement TodoMVC clear completed"
---

# PR Implementation Report: C08
<!-- Filename: docs/pr-messages/C08-clear-completed-pr.md -->

## 🎯 Summary
Wired the `.clear-completed` button in the TodoMVC footer to the existing `clearCompleted` store action and added reactive visibility so the button is hidden whenever no todos are marked complete. The button stays in the DOM at all times to keep the TodoMVC structure intact; only its inline `display` style toggles in response to signal updates.

## 🛠️ Key Changes
- **src/todoapp/components/Footer.js**: Imported `clearCompleted` from the shared store. Added `countCompletedTodos`, `clearCompletedVisibilityStyle`, and `handleClearCompleted` helpers. Bound `style` (reactive) and `onClick` (handler) attributes on the `.clear-completed` button.
- **tests/todoClearCompleted.test.js**: New Vitest suite covering empty/active/completed visibility transitions, click-to-clear behavior, seed-then-mount visibility, and the no-op click when nothing is completed.

## 💡 Technical Decisions
- **Inline `display: none` over conditional rendering**: Matches the existing `Footer` visibility pattern (`footerVisibilityStyle`) — keeps the node in the DOM so the TodoMVC class structure remains compliant for audit even when the button is hidden, and avoids any mount/unmount churn on every toggle.
- **Delegate to store, no local logic**: The `clearCompleted` store action already exists from C02. The component only forwards the click, mirroring the `TodoItem` toggle/destroy pattern.
- **Function-typed `style` attribute**: `createElement` wraps function-typed attributes in `createEffect`, so reading `todoStore.todos()` inside `clearCompletedVisibilityStyle` subscribes the binding to future todo updates without any manual wiring.

## 🧪 Verification Results

### Automated Tests
- [x] `bun run test` passes — 193 tests across 15 files, 0 failures (7 new C08 tests added to the 186 existing).
- [x] `bun run lint` (Biome) passes — 37 files checked, no fixes applied.

### Manual Audit (against `docs/audit.md`)
- [x] AQ14: Pass — `.clear-completed` is hidden with `display: none` until at least one todo is marked complete; becomes visible immediately on the first completion.
- [x] AQ15: Pass — clicking the button removes only todos with `completed: true`; active todos remain untouched.

## 📦 Artifacts
- **Test Output**: `bun run test` — 193 pass / 0 fail across 15 files.
- **Lint Output**: `bun run lint` — Biome checked 37 files, no errors.

---

### 🚀 Next Steps
Implement C09 (Double-Click Edit): toggle the `.editing` class on the `<li>` and focus the `.edit` input on label double-click.
