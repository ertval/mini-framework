> Legend: 🔴 Blocked · 🟡 Ready · 🟢 In Progress · ✅ Done · ⬜ Not Started
>
> **Requirements Legend**:
> - **RQ-***: Functional Requirements (`requirements.md`)
> - **AQ-***: Audit Acceptance Criteria (`audit.md`)

---

# mini-framework Ticket Tracker

Last refreshed: 2026-04-23

> **Note — A03 ticket management**: `mount` was implemented inside the A02 PR (`medvall/A02`) without a dedicated A03 branch or PR. The implementation and tests are correct, but the ticket was never formally closed. A dedicated `medvall/A03` PR was raised retroactively to acknowledge this and update the tracker.

> **Note — B06 ticket management**: Initial router test coverage was added incrementally across `B03`, `B04`, and `B05` (see `tests/router.test.js` history). The `sbusho/B06` PR closes the gap by adding explicit, criterion-grouped tests for **hash-to-callback mappings**, **URL normalization** (leading slash, multiple trailing slashes, bare `#//`), and **programmatic navigation** (sequenced `location.hash` writes, stop/restart, idempotent `stop()`), and formally closes the ticket.

## 1) Scope Contract

This tracker is requirements-first and audit-first.

Execution order is strict:

1. `docs/requirements.md` override
2. `docs/audit.md` override
3. TodoMVC compliance
4. Generic high-frequency application readiness (optional, non-blocking)

This repository does not implement any single downstream application as a required deliverable.

---

## 2) Team Assignment

| Track | Dev | Focus Area |
|-------|-----|------------|
| **A** | Dev 1 | Framework Core (DOM + State) |
| **B** | Dev 2 | Router + Events + ECS Extension |
| **C** | Dev 3 | TodoMVC Application |
| **D** | Dev 4 | Infra + Docs + Tests + Gates |

---

## 3) Requirement and Audit IDs

### Requirements IDs (from `docs/requirements.md`)

- `RQ1`: Framework orientation (inversion-of-control intent)
- `RQ2`: DOM abstraction implemented
- `RQ3`: Routing system implemented
- `RQ4`: State management implemented
- `RQ5`: Event handling implemented
- `RQ6`: TodoMVC implemented with required structure/behavior
- `RQ7`: Documentation is markdown
- `RQ8`: Documentation has top-level feature explanation
- `RQ9`: Documentation includes examples (create element, attributes, event, nesting)
- `RQ10`: Documentation explains why framework works
- `RQ11`: Project runnable from repository root
- `RQ12`: No prohibited frameworks (`React`, `Angular`, `Vue`, etc.)
- `RQ13`: Event handling differs from direct app-level `addEventListener` usage
- `RQ14`: Hidden/structural TodoMVC classes and IDs are present

### Audit IDs (from `docs/audit.md`)

- `AQ1`: No high-level framework used
- `AQ2`: Documentation is markdown
- `AQ3`: Documentation includes top-level framework overview
- `AQ4`: Documentation includes required examples
- `AQ5`: Documentation explains how framework works
- `AQ6`: TodoMVC contains expected elements
- `AQ7`: Classes and IDs match TodoMVC expectations
- `AQ8`: Add todo works
- `AQ9`: Footer appears after adding todo
- `AQ10`: Check/uncheck works
- `AQ11`: Remove todo works
- `AQ12`: Active filter shows unchecked only
- `AQ13`: Completed filter shows checked only
- `AQ14`: Clear completed appears when needed
- `AQ15`: Clear completed removes checked only
- `AQ16`: URL changes on Active/Completed
- `AQ17`: Counter updates correctly
- `AQ18`: Double click edit works
- `AQ19`: Good practices / quality baseline
- `AQ20`: Bonus performance similarity
- `AQ21`: Bonus easier DOM handling
- `AQ22`: Bonus easier routing handling
- `AQ23`: Bonus runtime efficiency
- `AQ24`: Bonus asynchronicity usage
- `AQ25`: Bonus overall quality
- `AQ26`: Social learning reflection
- `AQ27`: Social recommendation reflection

---

## Sprint 0 — Bootstrap and Guardrails

> **Goal**: Initialize project and establish quality gates.

| ID | Status | Ticket | Size | Deps | Coverage |
|----|--------|--------|------|------|----------|
| D01 | ✅ | **Project Scaffolding**: Setup `package.json` (type: module). Install Vite 6, Vitest (jsdom), and Biome. Create `src/framework/`, `src/todoapp/`, and `tests/` directories. | S | - | RQ11 |
| D02 | ✅ | **Framework Guardrails**: Implement automated check in tests to ensure `package.json` has ZERO runtime dependencies and no imported libraries from prohibited list (React, Vue, etc). | S | D01 | RQ12, AQ1 |
| D08 | ✅ | **Lint & Format Gate**: Configure `biome.json` for strict linting/formatting. Add `bun run lint` (biome check) and `bun run format` (biome format) scripts. | S | D01 | AQ19 |
| D06 | ✅ | **Runbook Documentation**: Create README.md with clear 'How to Run' instructions for devs: install, dev server, test suite, and lint gates. | S | D01 | RQ11, AQ19 |

## Sprint 1 — Framework Core APIs

> **Goal**: Implement reactivity engine and base DOM abstraction.

| ID | Status | Ticket | Size | Deps | Coverage |
|----|--------|--------|------|------|----------|
| A01 | ✅ | **Barrel Export Skeleton**: Create `src/framework/index.js` to re-export all future framework APIs. Setup empty modules for `dom.js`, `store.js`, `router.js`, `events.js`. | S | D01 | RQ11 |
| A02 | ✅ | **`createElement` Core**: Function returns real DOM nodes. Implementation must handle `tag`, `attrs` (object), and `...children` (mixed strings/nodes). Support nested array flattening for children. | M | A01 | RQ2, AQ6, AQ7 |
| A03 | ✅ | **`mount` Helper**: Utility `mount(element, container)` that uses `container.appendChild(element)`. Verify it handles mounting the root component node. | S | A02 | RQ2 |
| A04 | ✅ | **`createSignal`**: Implement fine-grained signal. Return `[getter, setter]`. Getter must register current active effect into a subscriber `Set`. Setter must notify all subscribers. | M | A01 | RQ4 |
| A05 | ✅ | **`createEffect`**: Implement dependency tracker. Effect executes immediately and pushes itself onto a global 'current effect' stack so signals can discover it during read. | M | A04 | RQ4 |
| A06 | ✅ | **State Store Wrapper**: Implement `createStore(initial)` as a centralized hub for multiple signals, providing a single object access pattern for application state. | S | A04 | RQ4 |
| A07 | ✅ | **Reactive DOM Bindings**: Extend `createElement` to detect if attribute values or children are functions. If so, wrap them in `createEffect` that surgicaly updates the specific DOM node. | L | A02, A05 | RQ2, RQ4 |
| B01 | ✅ | **Application `EventBus`**: Implement singleton `EventBus` class with `on(event, fn)`, `off(event, fn)`, and `emit(event, data)` methods. Use `Map<string, Set>` for handlers. | S | A01 | RQ5 |
| B02 | ✅ | **Declarative Event Binding**: In `createElement`, detect `on*` attributes (e.g., `onClick`). Map them to real `addEventListener` calls on the created DOM element. | M | A02 | RQ5, RQ13 |
| B03 | ✅ | **`createRouter` Core**: Implement hash router. Listen to `hashchange` event. Map hash fragments (e.g. `#/active`) to callback functions provided in configuration. | M | A01 | RQ3 |
| B04 | ✅ | **Router Signal Sync**: Add utility to automatically update a state signal based on route changes (e.g., updating a `filter` signal when URL changes). | S | B03, A06 | RQ3, RQ4 |
| B05 | ✅ | **Internal Route Fallbacks**: Ensure router handles unknown hashes by redirecting to a default path (typically `#/`). Normalize trailing slashes. | S | B03 | RQ3 |
| A08 | ✅ | **Inversion of Control Contract**: Implement bootstrapper where framework owns the loop. User provides a 'setup' fn that returns components, framework manages the DOM lifecycle. | M | A02, A05 | RQ1 |
| A10 | ⬜ | **Render Smoke Test**: Create a test proving that manual `innerHTML` manipulation is not used; all updates must flow through state signals and surgical DOM updates. | S | A08 | RQ1 |

## Sprint 2 — TodoMVC Structure and Core Behaviors

> **Goal**: Build the TodoMVC shell and implement basic task management.

| ID | Status | Ticket | Size | Deps | Coverage |
|----|--------|--------|------|------|----------|
| C01 | ✅ | **TodoMVC HTML Shell**: Construct the `.todoapp` section skeleton precisely as defined in `SDS.md §3`. Must include `.header`, `.main`, and `.footer` siblings. | M | A02, A03, D01 | RQ6, RQ14, AQ6, AQ7 |
| C12 | ⬜ | **CSS & Classes Audit**: Integrate `todomvc-app-css`. Verify that all structural classes (`.new-todo`, `.toggle-all`, `.todo-list`, `.todo-count`) are applied exactly. | S | C01 | RQ14, AQ7 |
| C02 | ✅ | **Store Definition**: Define global state: `todos` array and `filter` string. Implement actions: `addTodo`, `removeTodo`, `toggleTodo`, `toggleAll`, `clearCompleted`. | M | A04, A06 | RQ6 |
| C03 | ✅ | **Add Todo Flow**: Wire `.new-todo` input to `onKeyDown`. If key is 'Enter', trim value, call `addTodo`, and clear the input field. | M | C01, C02, B02 | AQ8 |
| C04 | ✅ | **Toggle & Destroy**: Implement `.toggle` checkbox behavior (updates completion state) and `.destroy` button (removes todo item from signal array). | M | C01, C02, B02 | AQ10, AQ11 |
| C05 | ✅ | **Footer Logic**: Implement reactive visibility for `.footer` (only show if todos exist) and `.todo-count` (calculates active items dynamically). | M | C01, C02 | AQ9, AQ17 |

## Sprint 3 — TodoMVC Filters, Editing, URL, and Tests

> **Goal**: Achieve full feature parity and test coverage.

| ID | Status | Ticket | Size | Deps | Coverage |
|----|--------|--------|------|------|----------|
| C06 | ⬜ | **Filter Routing**: Implement logic that filters the visible todo list based on state signal: 'All', 'Active' (uncompleted), or 'Completed'. Apply `.selected` class to links. | M | C01, C02, B03 | AQ12, AQ13 |
| C07 | ✅ | **Hash Synchronization**: Ensure clicking filter links updates `location.hash` and that browser back/forward buttons correctly update the UI filter state. | S | C06, B04 | AQ16 |
| C08 | ✅ | **Clear Completed**: Implement '.clear-completed' button. Hidden if no completed items. Removes all items with `completed: true` from the state. | M | C02, C06 | AQ14, AQ15 |
| C09 | ⬜ | **Double-Click Edit**: Double-clicking a task label must add `.editing` class to the `li`. Focus the `.edit` input immediately. UI must reflect pending changes. | L | C01, C02, B02 | AQ18 |
| C10 | ⬜ | **Edit Commitment**: On 'Enter' or 'Blur' in edit mode, save trimmed value. If empty after trimming, remove the todo entirely. Remove `.editing` class. | M | C09 | AQ18 |
| C11 | ⬜ | **Edit Cancel**: On 'Escape' key while editing, revert to original text value and exit edit mode without triggering a state update for the description. | S | C09 | AQ18 |
| A09 | ⬜ | **Core Unit Tests**: Write Vitest suites for `dom.js` (createElement/mount) and `store.js` (createSignal/createEffect/createStore) with 100% logic coverage. | M | A02..A08 | RQ2, RQ4, AQ19 |
| B06 | ✅ | **Router Unit Tests**: Create tests for `router.js` verifying hash-to-callback mappings, URL normalization, and programmatic navigation. | M | B03..B05 | RQ3, AQ16, AQ19 |
| B07 | ✅ | **Events Unit Tests**: Test `EventBus` pub/sub and verify declarative `on*` bindings correctly attach listeners and fire handlers with correct context. | M | B01, B02 | RQ5, RQ13, AQ19 |
| C14 | ⬜ | **Integration Test Suite**: Vitest + JSDOM suite performing full user flows (Add -> Toggle -> Filter -> Clear). Verify all `AQ` audit IDs pass in emulation. | L | C01..C12 | AQ6..AQ18 |
| C15 | ⬜ | **Audit Verification**: Final manual walkthrough of the TodoMVC app. Create a checklist entry confirming all IDs and classes match the spec exactly. | S | C14 | AQ6..AQ18 |
| D07 | ⬜ | **CI Test Pipeline**: Configure `bun test` to run all unit and integration tests. Ensure the project fails build if any test fails or Biome checks fail. | S | A09, B06, B07, C14 | AQ19 |

## Sprint 4 — Documentation Compliance and Required Gates

> **Goal**: Finalize developer documentation and perform last compliance checks.

| ID | Status | Ticket | Size | Deps | Coverage |
|----|--------|--------|------|------|----------|
| D03 | ✅ | **Feature Overview**: Document all core framework features in `docs/FRAMEWORK.md`. Use high-level descriptions as required by RQ8/AQ3. | S | - | RQ7, RQ8, AQ2, AQ3 |
| D04 | ✅ | **Interactive Examples**: Add copy-pasteable snippets for `createElement`, signal usage, and router setup to `docs/FRAMEWORK.md`. (RQ9/AQ4 compliant). | M | D03 | RQ9, AQ4 |
| D05 | ✅ | **Internal Mechanics Guide**: Write a 'How it Works' section in the docs explaining fine-grained reactivity and the 'no VDOM' surgical update approach. | M | D03 | RQ10, AQ5 |
| D09 | ⬜ | **Traceability Matrix**: Complete the Requirements Coverage Matrix in this tracker. Link every RQ/AQ ID to a specific implemented ticket. | S | - | RQ1..RQ14 |
| D10 | ⬜ | **Gate G1 Execution**: Formal sign-off for Framework Core. Run all core tests and verify exported API signatures. | S | Phase 1 complete | RQ1..RQ5 |
| D11 | ⬜ | **Gate G2 Execution**: Formal sign-off for Documentation. Verify all markdown files exist and contain required sections/examples. | S | D03..D06 | RQ7..RQ10, AQ2..AQ5 |
| D12 | ⬜ | **Gate G3 Execution**: Formal sign-off for TodoMVC. Pass all AQ IDs and verify pixel-perfect class/ID structure. | S | Phase 2 + Phase 3 complete | RQ6, RQ14, AQ6..AQ18 |
| D13 | ⬜ | **Gate G4 Execution**: Final zero-dependency check. verify `bun run test` and `bun run lint` pass in a clean environment. | S | D02, D07, D08 | AQ1, AQ19 |

## Sprint 5 — Optional High-Frequency Workload Extensions

> **Goal**: Implement performance optimizations and optional ECS utility.

<<<<<<< HEAD
| ID | Status | Ticket | Size | Deps | Coverage |
|----|--------|--------|------|------|----------|
| B09 | ⬜ | **ECS World & Systems**: Implement `ECSWorld` class. Support entity creation, component attachment, and systems that process specific component combinations. | L | A01 | AQ20, AQ23 |
| B10 | ⬜ | **Deterministic Timestep**: Implement a fixed-update game loop (`ecs.js`) that decoupled simulation from rendering (RequestAnimationFrame). Test for frame stability. | M | B09 | AQ20, AQ23 |
| B08 | ⬜ | **Batching Optimization**: Implement optional microtask batching for state updates, coalescing multiple signal changes into a single DOM commit phase. | M | B01..B04 | AQ24 |
| A11 | ⬜ | **Performance Hot-paths**: Optimize signal listener cleanup (memory leaks) and add checks to minimize DOM re-paints for large lists. | M | A09 | AQ20, AQ23 |
| C13 | ⬜ | **localStorage Provider**: Implement optional state persistence that saves todos to `localStorage` on change and hydration on app boot. | S | C02 | AQ25 |
| D14 | ⬜ | **The Bonus Gate**: Collect evidence for AQ20..AQ27. Capture performance delta from optimizations and retrospective notes on framework growth. | S | P5-1..P5-5 | AQ20..AQ27 |
=======
| ID | Ticket | Size | Status | Deps | Coverage |
|----|--------|------|--------|------|----------|
| B09 | **ECS World & Systems**: Implement `ECSWorld` class. Support entity creation, component attachment, and systems that process specific component combinations. | L | ✅ | A01 | AQ20, AQ23 |
| B10 | **Deterministic Timestep**: Implement a fixed-update game loop (`ecs.js`) that decoupled simulation from rendering (RequestAnimationFrame). Test for frame stability. | M | ⬜ | B09 | AQ20, AQ23 |
| B08 | **Batching Optimization**: Implement optional microtask batching for state updates, coalescing multiple signal changes into a single DOM commit phase. | M | ⬜ | B01..B04 | AQ24 |
| A11 | **Performance Hot-paths**: Optimize signal listener cleanup (memory leaks) and add checks to minimize DOM re-paints for large lists. | M | ⬜ | A09 | AQ20, AQ23 |
| C13 | **localStorage Provider**: Implement optional state persistence that saves todos to `localStorage` on change and hydration on app boot. | S | ⬜ | C02 | AQ25 |
| D14 | **The Bonus Gate**: Collect evidence for AQ20..AQ27. Capture performance delta from optimizations and retrospective notes on framework growth. | S | ⬜ | P5-1..P5-5 | AQ20..AQ27 |
>>>>>>> 9910bf9 (PR message for B09 and ticket-tracker updated)

---

## 5) Verification Gates

### Gate G1 - Framework Core Gate (Required)

Pass criteria:
- All Phase 1 tickets complete.
- Unit tests pass for framework modules.

Evidence:
- `bun test` output includes passing framework suites.
- `src/framework/` exports align with documentation.

### Gate G2 - Documentation Gate (Required)

Pass criteria:
- All docs are markdown and complete required sections.
- Required examples are present and aligned with current APIs.

Evidence:
- Documentation checklist with reviewer sign-off.

### Gate G3 - TodoMVC Functional Gate (Required)

Pass criteria:
- TodoMVC structure and behavior checks AQ6..AQ18 are fully satisfied.
- Integration tests and manual browser checklist are complete.

Evidence:
- Passing integration test output.
- Manual audit notes for selector/behavior checks.

### Gate G4 - Compliance Quality Gate (Required)

Pass criteria:
- No prohibited framework usage.
- `bun test` and `bun run lint` pass.

Evidence:
- Source/dependency inspection report.
- CI or local command logs.

### Gate G5 - Optional Bonus Gate

Pass criteria:
- Optional performance/asynchronicity tickets completed.
- Optional retrospective entries captured.

Evidence:
- Benchmark notes and retrospective notes.

---

## 6) Requirements Coverage Matrix

| Requirement ID | Requirement | Tickets | Gate |
|---|---|---|---|
| RQ1 | Framework inversion-of-control intent | A08, A10, D09 | G1 |
| RQ2 | DOM abstraction | A02, A03, A07, A09 | G1 |
| RQ3 | Routing system | B03, B04, B05, B06 | G1 |
| RQ4 | State management | A04, A05, A06, A07, C02 | G1 |
| RQ5 | Event handling | B01, B02, B07 | G1 |
| RQ6 | TodoMVC project | C01..C11, C14, C15 | G3 |
| RQ7 | Docs in markdown | D03 | G2 |
| RQ8 | Feature explanation in docs | D03 | G2 |
| RQ9 | Required code examples in docs | D04 | G2 |
| RQ10 | Explain why framework works | D05 | G2 |
| RQ11 | Runnable root structure | D01, D06 | G4 |
| RQ12 | No forbidden frameworks | D02 | G4 |
| RQ13 | Event handling differs from direct app-level addEventListener usage | B02, B07 | G1 |
| RQ14 | TodoMVC classes/IDs/hidden structure correctness | C01, C12, C14 | G3 |

---

## 7) Audit Coverage Matrix

| Audit ID | Audit Check | Tickets | Gate |
|---|---|---|---|
| AQ1 | No high-level framework used | D02 | G4 |
| AQ2 | Docs are markdown | D03 | G2 |
| AQ3 | Top-level framework overview present | D03 | G2 |
| AQ4 | Required examples present | D04 | G2 |
| AQ5 | Docs explain how framework works | D05 | G2 |
| AQ6 | TodoMVC contains expected elements | C01, C14, C15 | G3 |
| AQ7 | Classes/IDs correspond to examples | C01, C12, C14, C15 | G3 |
| AQ8 | Add todo works | C03, C14 | G3 |
| AQ9 | Footer appears when adding todo | C05, C14 | G3 |
| AQ10 | Check/uncheck works | C04, C14 | G3 |
| AQ11 | Remove todo works | C04, C14 | G3 |
| AQ12 | Active filter works | C06, C14 | G3 |
| AQ13 | Completed filter works | C06, C14 | G3 |
| AQ14 | Clear completed appears | C08, C14 | G3 |
| AQ15 | Clear completed removes checked only | C08, C14 | G3 |
| AQ16 | URL changes on Active/Completed | C07, C14 | G3 |
| AQ17 | Counter updates correctly | C05, C14 | G3 |
| AQ18 | Double click edit works | C09, C10, C11, C14 | G3 |
| AQ19 | Good practices | A09, B06, B07, D07, D08 | G4 |
| AQ20 | Bonus performance similarity | A11, B09, B10 | G5 |
| AQ21 | Bonus better DOM handling ergonomics | A02, A07, D04 | G5 |
| AQ22 | Bonus better routing ergonomics | B03, B04, B06 | G5 |
| AQ23 | Bonus efficient runtime behavior | A11, B08, B09 | G5 |
| AQ24 | Bonus asynchronicity usage | B08 | G5 |
| AQ25 | Bonus overall quality perception | C13, D14 | G5 |
| AQ26 | Social learning reflection | D14 | G5 |
| AQ27 | Social recommendation reflection | D14 | G5 |

---

## 8) Immediate Next Work Queue

1. Start Sprint 0 (`D01`, `D02`, `D08`, `D06`).
2. Start Sprint 1 core APIs (`A02`, `A04`, `A05`, `B01`, `B03`).
3. Build TodoMVC shell (`C01`) as soon as `A02` + `A03` are done.
4. Add integration tests (`C14`) as soon as first end-to-end todo flow is passing.

---

## Summary by Track

### Track A — 11 tickets

| Sprint | Tickets |
|--------|---------|
| S1 | A01, A02, A03, A04, A05, A06, A07, A08, A10 |
| S3 | A09 |
| S5 | A11 |

### Track B — 10 tickets

| Sprint | Tickets |
|--------|---------|
| S1 | B01, B02, B03, B04, B05 |
| S3 | B06, B07 |
| S5 | B09, B10, B08 |

### Track C — 15 tickets

| Sprint | Tickets |
|--------|---------|
| S2 | C01, C12, C02, C03, C04, C05 |
| S3 | C06, C07, C08, C09, C10, C11, C14, C15 |
| S5 | C13 |

### Track D — 14 tickets

| Sprint | Tickets |
|--------|---------|
| S0 | D01, D02, D08, D06 |
| S3 | D07 |
| S4 | D03, D04, D05, D09, D10, D11, D12, D13 |
| S5 | D14 |

---

## Total: 50 tickets

| Size | Count |
|------|-------|
| S (Small, < 2h) | 10 |
| M (Medium, 2-4h) | 35 |
| L (Large, 4-8h) | 5 |
| XL (Extra Large, > 8h) | 0 |
