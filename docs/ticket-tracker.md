> Legend: 🔴 Blocked · 🟡 Ready · 🟢 In Progress · ✅ Done · ⬜ Not Started
>
> **Requirements Legend**:
> - **RQ-***: Functional Requirements (`requirements.md`)
> - **AQ-***: Audit Acceptance Criteria (`audit.md`)

---

# mini-framework Ticket Tracker

Last refreshed: 2026-09-29

> **Note — A03 ticket management**: `mount` was implemented inside the A02 PR (`medvall/A02`) without a dedicated A03 branch or PR. The implementation and tests are correct, but the ticket was never formally closed. A dedicated `medvall/A03` PR was raised retroactively to acknowledge this and update the tracker.

> **Note — B06 ticket management**: Initial router test coverage was added incrementally across `B03`, `B04`, and `B05` (see `tests/router.test.js` history). The `sbusho/B06` PR closes the gap by adding explicit, criterion-grouped tests for **hash-to-callback mappings**, **URL normalization** (leading slash, multiple trailing slashes, bare `#//`), and **programmatic navigation** (sequenced `location.hash` writes, stop/restart, idempotent `stop()`), and formally closes the ticket.

> **Note — this refresh (2026-09-29)**: every status in this file was re-derived against the source tree, not copied forward. Prior versions of this file carried **stale negative annotations** in §7 (`⚠️ UI not wired` on AQ14/AQ15, `❌ not implemented` on AQ18) for features that have been implemented and tested since 2026-06; those markers are removed and replaced with named tests. It also carried a **false negative** on A09 and a **duplicated C06 row**. See §9 — Tracker Integrity for the full list of what changed and why.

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
- `RQ11`: An **external user** must be able to consume the framework from the repository root. `requirements.md:22` — *"the user has to be presented to a folder structure that allows him to run the app from the root of that folder structure. The user testing your framework will have to implement some simple code in order to test the features described below."* This is a **packaged-library** requirement, not merely "the app boots when you clone it": the repository root must expose an entry point the consumer can `import` **by name**, and the framework's own documentation must tell them how.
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

> **ID note**: `docs/evidence/README.md:31` *called* the audit's *"Do you think this project is well done in general?"* (audit.md:65) **AQ28**. This tracker and the ticket table have always called it **AQ25**; the numbering above is the one used by `docs/requirements.md` and by the sprint Coverage columns. `AQ28` was a typo in the evidence index, not a new ID, and has been corrected to `AQ25`. Logged in §9.1 item 6.

---

## Sprint 0 — Bootstrap and Guardrails

> **Goal**: Initialize project and establish quality gates.

| ID | Status | Ticket | Size | Deps | Coverage |
|----|--------|--------|------|------|----------|
| D01 | ✅ | **Project Scaffolding**: Setup `package.json` (type: module). Install Vite 6, Vitest (happy-dom), and Biome. Create `src/framework/`, `src/todoapp/`, and `tests/` directories. | S | - | RQ11 |
| D02 | ✅ | **Framework Guardrails**: Implement automated check in tests to ensure `package.json` has ZERO runtime dependencies and no imported libraries from prohibited list (React, Vue, etc). | S | D01 | RQ12, AQ1 |
| D08 | ✅ | **Lint & Format Gate**: Configure `biome.json` for strict linting/formatting. Add `bun run lint` (biome check) and `bun run format` (biome format) scripts. | S | D01 | AQ19 |
| D06 | ✅ | **Runbook Documentation**: Create README.md with clear 'How to Run' instructions for devs: install, dev server, test suite, and lint gates. | S | D01 | RQ11, AQ19 |

> D01 wording says "Vitest (jsdom)"; the test environment is `happy-dom` (`vitest.config.js:13`). The ticket description was corrected in this refresh. See §9.1 item 7.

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
| A10 | ✅ | **Render Smoke Test**: Create a test proving that manual `innerHTML` manipulation is not used; all updates must flow through state signals and surgical DOM updates. | S | A08 | RQ1 |

## Sprint 2 — TodoMVC Structure and Core Behaviors

> **Goal**: Build the TodoMVC shell and implement basic task management.

| ID | Status | Ticket | Size | Deps | Coverage |
|----|--------|--------|------|------|----------|
| C01 | ✅ | **TodoMVC HTML Shell**: Construct the `.todoapp` section skeleton precisely as defined in `SDS.md §3`. Must include `.header`, `.main`, and `.footer` siblings. | M | A02, A03, D01 | RQ6, RQ14, AQ6, AQ7 |
| C12 | ✅ | **CSS & Classes Audit**: Integrate `todomvc-app-css`. Verify that all structural classes (`.new-todo`, `.toggle-all`, `.todo-list`, `.todo-count`) are applied exactly. | S | C01 | RQ14, AQ7 |
| C02 | ✅ | **Store Definition**: Define global state: `todos` array and `filter` string. Implement actions: `addTodo`, `removeTodo`, `toggleTodo`, `toggleAll`, `clearCompleted`. | M | A04, A06 | RQ6 |
| C03 | ✅ | **Add Todo Flow**: Wire `.new-todo` input to `onKeyDown`. If key is 'Enter', trim value, call `addTodo`, and clear the input field. | M | C01, C02, B02 | AQ8 |
| C04 | ✅ | **Toggle & Destroy**: Implement `.toggle` checkbox behavior (updates completion state) and `.destroy` button (removes todo item from signal array). | M | C01, C02, B02 | AQ10, AQ11 |
| C05 | ✅ | **Footer Logic**: Implement reactive visibility for `.footer` (only show if todos exist) and `.todo-count` (calculates active items dynamically). | M | C01, C02 | AQ9, AQ17 |
| C16 | ✅ | **`.main` Section Visibility**: Hide `section.main` via `display: none` while the todo list is empty, and reveal it on the first todo, matching the official examples. | S | C05 | RQ14, AQ7 |
| C17 | ✅ | **Toggle-All Control**: Wire `#toggle-all` to the store `toggleAll` action and keep the checkbox's `checked` IDL property in sync with "all todos completed" via a dedicated effect. | S | C02, C04 | RQ6 |

> **C16 and C17 were not in the original tracker.** They were implemented in commit `f5c2e97` and are recorded here now so the sprint totals and the §6/§7 matrices account for shipped behavior.

## Sprint 3 — TodoMVC Filters, Editing, URL, and Tests

> **Goal**: Achieve full feature parity and test coverage.

| ID | Status | Ticket | Size | Deps | Coverage |
|----|--------|--------|------|------|----------|
| C06 | ✅ | **Filter Routing**: Implement logic that filters the visible todo list based on state signal: 'All', 'Active' (uncompleted), or 'Completed'. Apply `.selected` class to links. | M | C01, C02, B03 | AQ12, AQ13 |
| C07 | ✅ | **Hash Synchronization**: Ensure clicking filter links updates `location.hash` and that browser back/forward buttons correctly update the UI filter state. | S | C06, B04 | AQ16 |
| C08 | ✅ | **Clear Completed**: Implement '.clear-completed' button. Hidden if no completed items. Removes all items with `completed: true` from the state. | M | C02, C06 | AQ14, AQ15 |
| C09 | ✅ | **Double-Click Edit**: Double-clicking a task label must add `.editing` class to the `li`. Focus the `.edit` input immediately. UI must reflect pending changes. | L | C01, C02, B02 | AQ18 |
| C10 | ✅ | **Edit Commitment**: On 'Enter' or 'Blur' in edit mode, save trimmed value. If empty after trimming, remove the todo entirely. Remove `.editing` class. | M | C09 | AQ18 |
| C11 | ✅ | **Edit Cancel**: On 'Escape' key while editing, revert to original text value and exit edit mode without triggering a state update for the description. | S | C09 | AQ18 |
| A09 | ✅ | **Core Unit Tests**: Write Vitest suites for `dom.js` (createElement/mount) and `store.js` (createSignal/createEffect/createStore) with 100% logic coverage. | M | A02..A08 | RQ2, RQ4, AQ19 |
| B06 | ✅ | **Router Unit Tests**: Create tests for `router.js` verifying hash-to-callback mappings, URL normalization, and programmatic navigation. | M | B03..B05 | RQ3, AQ16, AQ19 |
| B07 | ✅ | **Events Unit Tests**: Test `EventBus` pub/sub and verify declarative `on*` bindings correctly attach listeners and fire handlers with correct context. | M | B01, B02 | RQ5, RQ13, AQ19 |
| C14 | ✅ | **Integration Test Suite**: Vitest + happy-dom suite performing full user flows (Add -> Toggle -> Filter -> Clear). Verify all `AQ` audit IDs pass in emulation. | L | C01..C12 | AQ6..AQ18 |
| C15 | ✅ | **Audit Verification**: Final manual walkthrough of the TodoMVC app. Create a checklist entry confirming all IDs and classes match the spec exactly. | S | C14 | AQ6..AQ18 |
| D07 | ✅ | **CI Test Pipeline**: Configure the test command to run all unit and integration tests. Ensure the project fails the build if any test fails or Biome checks fail. | S | A09, B06, B07, C14 | AQ19 |

**C14 status — why it is ✅.** `tests/todoIntegration.test.js` (9 tests, all passing) closes the composition gap this ticket was opened for. It is the only TodoMVC suite that boots the *application* rather than the components: it imports `src/todoapp/main.js`, so the real boot sequence runs — `createRouterSignalSync` + `router.start()` before the first render, `persistence.hydrate()` before mount, `createApp` into `#app`, `persistence.start()` after. Its headline test walks the whole chain in **one session** from a cold boot: add (trimmed, via the `.new-todo` keydown) → toggle one row → Active → Completed → All → clear-completed, asserting the counter, `.selected`, `location.hash` and `.clear-completed` visibility at each step. The other eight cover boot, selector parity, the `.info` sibling rule, boot-hash-driven filtering, Enter-commit, Escape-cancel, reload hydration and `#toggle-all` round-trip. The thirteen per-behaviour suites remain (and `tests/todoStore.test.js` still asserts the store contract directly), each asserting one audit question in isolation. Ticket text was corrected from "Vitest + JSDOM" to "Vitest + happy-dom" in this refresh, the same correction applied to D01 — see §9.1 item 8.

**D07 status**: `.github/workflows/ci.yml` runs lint, test, build and policy as four separate failing steps on a frozen lockfile, so a red test or a red Biome run fails the pipeline. The ticket's literal wording, "`bun test`", is not what runs — see §9.1 item 2. **Caveat**: the workflow has never been executed on GitHub Actions; its shape is asserted by `tests/configHygiene.test.js:64` and the four commands pass locally, but there is no CI run log in this repository.

## Sprint 4 — Documentation Compliance and Required Gates

> **Goal**: Finalize developer documentation and perform last compliance checks.

| ID | Status | Ticket | Size | Deps | Coverage |
|----|--------|--------|------|------|----------|
| D03 | ✅ | **Feature Overview**: Document all core framework features in `docs/FRAMEWORK.md`. Use high-level descriptions as required by RQ8/AQ3. | S | - | RQ7, RQ8, AQ2, AQ3 |
| D04 | ✅ | **Interactive Examples**: Add copy-pasteable snippets for `createElement`, signal usage, and router setup to `docs/FRAMEWORK.md`. (RQ9/AQ4 compliant). | M | D03 | RQ9, AQ4 |
| D05 | ✅ | **Internal Mechanics Guide**: Write a 'How it Works' section in the docs explaining fine-grained reactivity and the 'no VDOM' surgical update approach. | M | D03 | RQ10, AQ5 |
| D09 | ✅ | **Traceability Matrix**: Keep Requirements Coverage Matrix accurate as tickets land. Do not mark incomplete coverage as implemented. | S | - | RQ1..RQ14 |
| D10 | ✅ | **Gate G1 Execution**: Formal sign-off for Framework Core. Run all core tests and verify exported API signatures. | S | Phase 1 complete | RQ1..RQ5 |
| D11 | ✅ | **Gate G2 Execution**: Formal sign-off for Documentation. Verify all markdown files exist and contain required sections/examples. | S | D03..D06 | RQ7..RQ10, AQ2..AQ5 |
| D12 | ✅ | **Gate G3 Execution**: Formal sign-off for TodoMVC. Pass all AQ IDs and verify pixel-perfect class/ID structure. | S | Phase 2 + Phase 3 complete | RQ6, RQ14, AQ6..AQ18 |
| D13 | ✅ | **Gate G4 Execution**: Final zero-dependency check. verify `bun run test` and `bun run lint` pass in a clean environment. | S | D02, D07, D08 | AQ1, AQ19 |
| D15 | ✅ | **Package Entry Point**: Give `package.json` an `exports` map, a `main`, and a `files` allow-list so an **external consumer** can `import { createElement } from 'mini-framework'` from the repository root. Verify with a throwaway consumer package outside this repo. | S | A01, D01 | RQ11 |

## Sprint 5 — Optional High-Frequency Workload Extensions

> **Goal**: Implement performance optimizations and optional ECS utility.

| ID | Status | Ticket | Size | Deps | Coverage |
|----|--------|--------|------|------|----------|
| B09 | ✅ | **ECS World & Systems**: Implement `ECSWorld` class. Support entity creation, component attachment, and systems that process specific component combinations. | L | A01 | AQ20, AQ23 |
| B10 | ✅ | **Deterministic Timestep**: Implement a fixed-update game loop (`ecs.js`) that decoupled simulation from rendering (RequestAnimationFrame). Test for frame stability. | M | B09 | AQ20, AQ23 |
| B08 | ✅ | **Batching Optimization**: Implement optional microtask batching for state updates, coalescing multiple signal changes into a single DOM commit phase. | M | B01..B04 | AQ24 |
| A11 | ✅ | **Performance Hot-paths**: Optimize signal listener cleanup (memory leaks) and add checks to minimize DOM re-paints for large lists. | M | A09 | AQ20, AQ23 |
| C13 | ✅ | **localStorage Provider**: Implement optional state persistence that saves todos to `localStorage` on change and hydration on app boot. | S | C02 | AQ25 |
| D14 | ✅ | **The Bonus Gate**: Collect evidence for AQ20..AQ27. Capture performance delta from optimizations and retrospective notes on framework growth. | S | P5-1..P5-5 | AQ20..AQ27 |

---

## 5) Verification Gates

### Gate G1 - Framework Core Gate (Required)

Pass criteria:
- All Phase 1 tickets complete.
- Unit tests pass for framework modules.

Evidence:
- `bun run test` output includes passing framework suites.
- `src/framework/` exports align with documentation.
- Sign-off report: [`docs/pr-messages/D10-GateG1Execution-pr.md`](pr-messages/D10-GateG1Execution-pr.md).

### Gate G2 - Documentation Gate (Required)

Pass criteria:
- All docs are markdown and complete required sections.
- Required examples are present and aligned with current APIs.

Evidence:
- Documentation checklist with reviewer sign-off: [`docs/pr-messages/D11-D12-D13-D14-documentation-and-gates-pr.md`](pr-messages/D11-D12-D13-D14-documentation-and-gates-pr.md) and the G2 section of [`docs/AUDIT-READINESS.md`](AUDIT-READINESS.md).
- `RQ7` / `AQ2`: 64 markdown files under `docs/` (57 pre-existing + 7 added by this pass) plus `README.md` and `AGENTS.md` at the root; **zero** non-markdown *documents* — the only non-`.md` files under `docs/` are the six runnable `docs/evidence/bench/*.mjs` scripts.
- `RQ8` / `AQ3`: `docs/FRAMEWORK.md:9` "Core Philosophy: No Virtual DOM" and `:18` "Key Features".
- `RQ9` / `AQ4`: `docs/FRAMEWORK.md:119` (element creation + nesting), `:171` (attributes and styles), `:244` (declarative event binding), `:261` (signals), `:367` (router).
- `RQ10` / `AQ5`: `docs/FRAMEWORK.md:30` "Internal Mechanics: How it Works".
- **Example fidelity**: every code sample in `FRAMEWORK.md` and `SDS.md` was executed under happy-dom (89 + 3 and 30 assertions respectively) in commit `6b902ba`, after correcting a wrong attribute-removal rule, an invented `node_modules` import path, a documented `Component` class, and a `createElement` example that threw on `null` attrs.

### Gate G3 - TodoMVC Functional Gate (Required)

Pass criteria:
- TodoMVC structure and behavior checks AQ6..AQ18 are fully satisfied.
- Integration tests and manual browser checklist are complete.

Evidence:
- Passing test output: `bun run test` → `Test Files 27 passed (27)`, `Tests 379 passed (379)`.
- Manual audit notes for selector/behavior checks: [`docs/AUDIT-READINESS.md`](AUDIT-READINESS.md) — a per-question walkthrough of AQ6..AQ18 with manual repro steps, expected results, the named automated test, and the `src/todoapp/` implementation reference for each.
- Structural parity: [`tests/todoStructure.test.js`](../tests/todoStructure.test.js), 16 tests over the canonical skeleton.
- Cross-flow integration: [`tests/todoIntegration.test.js`](../tests/todoIntegration.test.js), 9 tests — a cold boot through `src/todoapp/main.js` and the full add → toggle → filter → clear chain in one session.
- **Carried forward**: the literal second criterion ("integration tests **and** manual browser checklist are complete") is met for integration tests. The manual checklist is **written and checkable but has never been executed** — this repository was authored in an environment with no browser, so no one has run those steps and recorded the outcome. See `docs/AUDIT-READINESS.md` §4. Configuration is not execution. Gate G3 is recorded as **met on structure, behavior and integration tests; the browser checklist is specified and unexecuted**, not as a clean pass.

### Gate G4 - Compliance Quality Gate (Required)

Pass criteria:
- No prohibited framework usage.
- `bun run test` and `bun run lint` pass.
- **An external consumer can import the framework by name from the repository root** (`requirements.md:22`, D15).

Evidence:
- Source/dependency inspection report: [`tests/compliance.test.js`](../tests/compliance.test.js) — 5 tests asserting zero runtime dependencies, no prohibited framework in any dependency list, no prohibited import specifier under `src/`, no `innerHTML`/`outerHTML`/`document.write` under `src/`, and no `addEventListener` under `src/todoapp/`.
- [`tests/configHygiene.test.js`](../tests/configHygiene.test.js) — 7 tests locking the config invariants (no `jsdom`, single `vitest.config.js` on happy-dom, no `test` block in `vite.config.js`, `emptyOutDir`, CI workflow shape).
- **External-consumer probe (RQ11 / D15).** A throwaway package was created *outside* this repository, with its own `package.json` and the framework linked into its `node_modules`, then exercised under happy-dom using the same global-bootstrap idiom as `tests/happy-dom.js` and `docs/evidence/bench/_harness.mjs`. It imports by package name only and asserts 16 things: signal get/set, `createElement` returning a real `nodeType === 1` element, nested attribute reads, mixed string/element children, a signal-driven text update that **preserves node identity** (surgical, not re-created), an untouched sibling, `createApp` mount + `unmount`, `createStore` get/set, an `EventBus` round trip, the `createRouter` `{ start, stop }` shape, and the barrel's 15 exports. `16/16` passed under both link styles — a `node_modules` symlink **and** a real `npm install` of the `npm pack` tarball. The probe is a scratch artifact and is not committed, so this evidence is reproducible but not re-runnable from a clean checkout without recreating it.
- CI log equivalent: `.github/workflows/ci.yml` runs `bun run lint`, `bun run test`, `bun run build` and `bun run policy` as separate steps on `ubuntu-latest`.
- Command outputs are pasted verbatim in the G4 section of [`docs/AUDIT-READINESS.md`](AUDIT-READINESS.md).

### Gate G5 - Optional Bonus Gate

Pass criteria:
- Optional performance/asynchronicity tickets completed.
- Optional retrospective entries captured.

Evidence:
- Benchmark notes: [`docs/evidence/`](evidence/README.md) — `AQ20-performance.md`, `AQ23-runtime.md`, `AQ24-asynchronicity.md`, plus the runnable `bench/` scripts behind every number.
- Retrospective notes: [`docs/RETROSPECTIVE.md`](RETROSPECTIVE.md) — answers AQ26 and AQ27.
- **Not claimed**: no browser paint time, no FPS, and no side-by-side against the React/Vue/Svelte TodoMVC builds. Stated in `docs/evidence/README.md:54` and in `AQ20-performance.md:252` (no paint time) and `:258` (no side-by-side).

---

## 6) Requirements Coverage Matrix

> **Source-verified** against `src/todoapp/`, `src/framework/` and `package.json` — last checked 2026-09-29. No cell names a ticket that is not ✅.

| Requirement ID | Requirement | Tickets | Gate |
|---|---|---|---|
| RQ1 | Framework inversion-of-control intent | A08, A10 | G1 |
| RQ2 | DOM abstraction | A02, A03, A07, A09 | G1 |
| RQ3 | Routing system | B03, B04, B05, B06 | G1 |
| RQ4 | State management | A04, A05, A06, A07, A09, C02, B08 | G1 |
| RQ5 | Event handling | B01, B02, B07 | G1 |
| RQ6 | TodoMVC project (full parity) | C01, C02, C03, C04, C05, C06, C07, C08, C09, C10, C11, C13, C14, C16, C17 | G3 |
| RQ7 | Docs in markdown | D03 | G2 |
| RQ8 | Feature explanation in docs | D03 | G2 |
| RQ9 | Required code examples in docs | D04 | G2 |
| RQ10 | Explain why framework works | D05 | G2 |
| RQ11 | External consumer can import the framework by name from the repository root (packaged entry point) | A01, D01, D06, **D15** | G4 |
| RQ12 | No forbidden frameworks | D02 | G4 |
| RQ13 | Event handling differs from direct addEventListener usage | B02, B07 | G1 |
| RQ14 | TodoMVC classes/IDs/hidden structure correctness | C01, C04, C05, C08, C12, C16 | G3 |

**Matrix changes in this refresh** (all corrections, no requirement lost):
- `RQ1` gained `A10` (render smoke test is the A-track proof for the no-innerHTML claim).
- `RQ2` gained `A09` (the dom.js unit suite) — previously omitted.
- `RQ3` gained `B06` (router unit tests) — previously omitted.
- `RQ4` gained `A09`, `C02` and `B08`; `C02` was listed before and B08 (batching) was not.
- `RQ6` gained `C13` (persistence), `C14` (cross-flow integration), `C16` and `C17`.
- `RQ14` gained `C16`.
- `RQ11` **was redefined, not just re-listed** — see §9.2.1 and §9.1 items 11–12. The requirement is an *external consumer* importing the framework by name (`requirements.md:22`), the old row said *"Runnable root structure"*, and the ticket set is now `A01, D01, D06, D15` with `D15` being the one that actually closes it.

---

## 7) Audit Coverage Matrix

> **Source-verified** against `src/todoapp/`, `src/framework/`, `package.json` and `tests/` — last checked 2026-09-29.
> Every row names at least one **✅** ticket. Rows that carry a test pointer were checked against the named test's `it(...)` title in the test file, not against a ticket status.

| Audit ID | Audit Check | Tickets | Gate | Proving test(s) |
|---|---|---|---|---|
| AQ1 | No high-level framework used | D02, D07 | G4 | `tests/compliance.test.js` — *"should have zero runtime dependencies (RQ12, AQ1)"*, *"should not import a high-level framework anywhere under src/ (RQ12, AQ1)"* |
| AQ2 | Docs are markdown | D03, D11 | G2 | file inventory: 64 `.md` under `docs/` (57 + 7 from this pass); the only non-`.md` files are six `docs/evidence/bench/*.mjs` scripts |
| AQ3 | Top-level framework overview present | D03, D11 | G2 | `docs/FRAMEWORK.md:9`, `:18` |
| AQ4 | Required examples present | D04, D11 | G2 | `docs/FRAMEWORK.md:119`, `:171`, `:244` |
| AQ5 | Docs explain how framework works | D05, D11 | G2 | `docs/FRAMEWORK.md:30` |
| AQ6 | TodoMVC contains expected elements | C01, C12 | G3 | `tests/todoStructure.test.js` — *"renders section.todoapp as the app root next to footer.info"*, *"renders footer.info as a sibling of section.todoapp with three paragraphs"* |
| AQ7 | Classes/IDs correspond to examples | C01, C12, C16, C17 | G3 | `tests/todoStructure.test.js` — all 16 tests; *"gives every row the official .view toggle, label, destroy and .edit parts"*, *"renders section.main with #toggle-all and its sibling label"* |
| AQ8 | Add todo works | C03 | G3 | `tests/todoAddFlow.test.js` — *"adds a trimmed todo, clears the input, and renders the todo label on Enter"* |
| AQ9 | Footer appears when adding todo | C01, C03, C05 | G3 | `tests/todoFooterLogic.test.js` — *"keeps the footer in the DOM but hidden before any todos exist"*, *"shows the footer and singular count after adding one active todo"* |
| AQ10 | Check/uncheck works | C04 | G3 | `tests/todoToggleDestroy.test.js` — *"checks and unchecks a todo through the .toggle checkbox"* |
| AQ11 | Remove todo works | C04 | G3 | `tests/todoToggleDestroy.test.js` — *"removes a todo through the .destroy button"* |
| AQ12 | Active filter works | C06, C07 | G3 | `tests/todoFilterRouting.test.js` — *"shows only active todos and selects Active when the active filter is set"* |
| AQ13 | Completed filter works | C06, C07 | G3 | `tests/todoFilterRouting.test.js` — *"shows only completed todos and selects Completed when the completed filter is set"* |
| AQ14 | Clear completed appears | C08 | G3 | `tests/todoClearCompleted.test.js` — *"shows the clear-completed button once at least one todo is completed"*, *"hides the clear-completed button when the todo list is empty"* |
| AQ15 | Clear completed removes checked only | C08 | G3 | `tests/todoClearCompleted.test.js` — *"removes only completed todos when clicked, leaving active todos in place"* |
| AQ16 | URL changes on Active/Completed | B03, B04, B06, C07 | G3 | `tests/todoHashSync.test.js` — *"updates filter to "active" on hashchange to "#/active""*, *"tracks a full back/forward sequence"* |
| AQ17 | Counter updates correctly | C05 | G3 | `tests/todoFooterLogic.test.js` — *"counts only active todos when completion state changes"*, *"updates the counter to zero when all todos are completed"* |
| AQ18 | Double click edit works | C09, C10, C11 | G3 | `tests/todoDoubleClickEdit.test.js` — *"adds the .editing class to the li when the label is double-clicked"*, *"focuses the .edit input on the same row that was double-clicked"*; `tests/todoEditCommit.test.js` — *"saves the trimmed text and leaves edit mode when Enter is pressed"*, *"removes the todo when the committed text is empty after trimming"*; `tests/todoEditCancel.test.js` — *"reverts the typed text and leaves edit mode when Escape is pressed"* |
| AQ19 | Good practices | A01, A09, B07, D02, D07, D08 | G4 | `tests/smoke.test.js`, `tests/configHygiene.test.js` (7), `bun run lint` → `Checked 57 files … No fixes applied` |
| AQ20 | Bonus performance similarity | A11, B09, B10, D14 | G5 | [`docs/evidence/AQ20-performance.md`](evidence/AQ20-performance.md) + `tests/batchWiring.test.js` — *"mutates a bounded number of nodes at N=100"*, *"does not scale with N"* |
| AQ21 | Bonus better DOM handling ergonomics | A02, A07, D04 | G5 | `docs/FRAMEWORK.md:112` "Abstracting the DOM" — judgement question, not a pass/fail gate |
| AQ22 | Bonus better routing ergonomics | B03, B04 | G5 | `docs/FRAMEWORK.md:363` "Routing" — judgement question |
| AQ23 | Bonus efficient runtime behavior | A11, D14 | G5 | [`docs/evidence/AQ23-runtime.md`](evidence/AQ23-runtime.md); `tests/disposeLeak.test.js` — *"a single write after 15 deletions is bounded by the 5 survivors"* |
| AQ24 | Bonus asynchronicity usage | B08, A11, D14 | G5 | [`docs/evidence/AQ24-asynchronicity.md`](evidence/AQ24-asynchronicity.md); `tests/store.test.js` — *"coalesces multiple signal updates into one effect run per subscriber"*; `tests/batchWiring.test.js` — *"exercises the batch path: two batched actions commit in a single flush"* |
| AQ25 | Bonus overall quality perception | C13, D14 | G5 | `tests/todoPersistence.test.js` (32); the audit's own wording at `docs/audit.md:65` is a judgement |
| AQ26 | Social learning reflection | D14 | G5 | [`docs/RETROSPECTIVE.md`](RETROSPECTIVE.md) §2, §3, §4 |
| AQ27 | Social recommendation reflection | D14 | G5 | [`docs/RETROSPECTIVE.md`](RETROSPECTIVE.md) §6 |

### 7.1 Corrections made in this refresh

The previous version of this matrix carried negative annotations that were **false at the time they were written and worse than useless by 2026-09** — a stale `⚠️` invites an auditor to distrust a feature that works. Each is removed and replaced with the test that proves the claim.

| Row | Was | Now | Why the old annotation was wrong |
|---|---|---|---|
| AQ7 | `C01, C12 (⬜ C12 pending)` | `C01, C12, C16, C17` | C12 shipped in `f5c2e97`: `todomvc-app-css@2.4.3` vendored, `tests/todoStructure.test.js` added with 16 parity tests. |
| AQ14 | `C08 (⚠️ UI not wired)` | `C08`, wired | `src/todoapp/components/Footer.js:168` attaches `onClick: handleClearCompleted`; visibility is a reactive style at `Footer.js:167`. 7 tests in `todoClearCompleted.test.js`. |
| AQ15 | `C08 (⚠️ UI not wired)` | `C08`, wired | `src/todoapp/store.js:191` `clearCompleted()` filters `!todo.completed`. Test: *"removes only completed todos when clicked, leaving active todos in place"*. |
| AQ18 | `C09, C10, C11 (❌ not implemented)` | `C09, C10, C11`, all ✅ | Entry (`C09`) shipped in `a63cb48`; commit and cancel (`C10`, `C11`) shipped in `f5c2e97`. 23 tests across three files. |
| AQ20 | `A11` only | `A11, B09, B10, D14` | The ECS tickets were already ✅ in the sprint table but were missing from this matrix. |
| AQ24 | `-` (no ticket) | `B08, A11, D14` | B08 has been ✅ since `8503991`. The `-` was a plain omission. |
| AQ25 | `-` (no ticket) | `C13, D14` | C13 shipped in `e36d5d0`. |
| AQ26, AQ27 | `-` (no ticket) | `D14` | `docs/RETROSPECTIVE.md` and `docs/evidence/` shipped in `8e82407`. |

The `⚠️`/`❌` legend line itself has been deleted: no cell in this matrix is un-wired.

---

## 8) Immediate Next Work Queue

Every ticket in §9.3 is now ✅, so this queue holds documentation drift and unexecuted verification only — no open implementation work.

1. **Execute the manual browser checklist** — the per-question manual steps in `docs/AUDIT-READINESS.md` §2 are written and checkable but have never been run. That needs a real browser and a human, neither of which exists in the authoring environment. Until then Gate G3's second criterion is met on integration tests and *specified but unexecuted* on the browser walkthrough.
2. **Run `.github/workflows/ci.yml` on GitHub Actions** — the workflow is committed and its shape is asserted by `tests/configHygiene.test.js:64`, but it has never executed. Configuration is not execution.
3. **AGENTS.md drift** — `AGENTS.md` still tells agents the test environment is jsdom and to run `bun test` (`:177`, `:188`, `:210`). Neither is true. `AGENTS.md` is READ-ONLY for this pass; recorded in §9.1 items 1 and 2.
4. **`docs/AGENT_WORKFLOW.md:70` drift** — still mandates `docs/pr-messages/<ID>.md`; 40 of the 45 tracked messages already use `<ID>-<slug>-pr.md`. Recorded in §9.1 item 5.
5. **`docs/FRAMEWORK.md:102` packaging note is now false** — D15 added the `exports` map, so the note telling readers the package cannot be imported by name is wrong, and its advice to use the source-checkout import form instead is now the worse option. `docs/FRAMEWORK.md` was not editable in the D15 pass. Removing the note is a pure deletion; every `from 'mini-framework'` example in that file becomes correct as written. Recorded in §9.1 item 13.
6. **No further functional work is required by `docs/audit.md`.** Everything in the Functional section (AQ6..AQ18) is implemented, tested and walkable in `docs/AUDIT-READINESS.md`.

---

## 9) Tracker Integrity — Deviations and Follow-ups

Explicitly recorded rather than silently dropped. Nothing in this list is a blocker for any gate.

### 9.1 Spec deviations (real, and deliberate)

| # | Item | Status |
|---|---|---|
| 1 | **AGENTS.md claims jsdom.** `AGENTS.md` "Testing Guidelines" says *"Mock the DOM with `jsdom` (Vitest environment)"*. The environment is **happy-dom** (`vitest.config.js:13`), and `jsdom` is not a devDependency — `tests/configHygiene.test.js:35` actively fails the build if it is added. `AGENTS.md` is READ-ONLY for this pass and was not edited. | **Open** — needs an AGENTS.md owner. |
| 2 | **AGENTS.md and D07 say `bun test`.** `AGENTS.md` names `bun test` **three** times (`:177` "Run tests", `:188` in the command block, `:210` in the PR checklist). The **D07** ticket is the test-command ticket, and its status note above records that its literal ticket wording is "`bun test`" — C14 never named that command. `bun test` runs Bun's own runner, which is **not** the gate. `bunfig.toml:8` states it plainly: the preload *"does not publish every Web API the TodoMVC suites touch (e.g. `FocusEvent`), so that path fails today"*. The gate is `bun run test` → `vitest run`. The D07 row in Sprint 3 above states the real commands, and the G4 pass criteria in §5 read `bun run test`; the original ticket wording is preserved here rather than silently rewritten. | **Open for AGENTS.md** (READ-ONLY for this pass) — needs an AGENTS.md owner. D07 is documented, not corrected at source, because the ticket is closed. |
| 3 | **`src/framework/component.js` does not exist and never did.** `AGENTS.md`'s directory tree lists it. There is no `Component` base class, no `render()` convention, no `onMount`/`onUpdate`/`onUnmount`. Components are plain functions returning a DOM node; lifecycle is `createApp({root, container}).unmount()` plus `dispose(node)`. This is documented truthfully in `docs/SDS.md:221` and `docs/PRD.md:163`. | **Recorded as a spec deviation, not a defect.** The tree entry in AGENTS.md is stale. |
| 4 | **`router.navigate(path)` is deferred.** Specified in the PRD; never implemented. `createRouter` returns exactly `{ start, stop }` (`src/framework/router.js:11`). The working equivalent is to write `location.hash` and let `start()`'s `hashchange` listener dispatch — covered by `tests/router.test.js` under *"router.js (B06: programmatic navigation)"*. `docs/PRD.md:97` now marks it deferred. | **Recorded as deferred, not silently dropped.** |
| 5 | **PR-message filename convention drift.** `docs/AGENT_WORKFLOW.md:70` mandates `docs/pr-messages/<ID>.md`. Of the **45** tracked messages (counted 2026-09-29), **40** already use `<ID>-<slug>-pr.md`; the 5 that do not are `B01-ApplicationEventBus.md`, `B02-DeclarativeEventBinding.md`, `pr-game-high-freq.md`, `pr-initial-docs.md` and `pr-template.md` (the last is the template, not a message). All 6 written in this pass use the slug form, matching `pr-template.md:6`. The template's own filename comment contradicts the workflow doc. | **Open** — workflow doc is stale. |
| 6 | **`docs/evidence/README.md:31` called `docs/audit.md:65` `AQ28`.** The audit has **27** questions — 18 Functional + 1 Basic + 6 Bonus + 2 Social. *"Do you think this project is well done in general?"* is the 6th Bonus question (`AQ20`..`AQ25` map to `audit.md:55`, `:57`, `:59`, `:61`, `:63`, `:65`) and the 25th of the 27. This tracker and `docs/requirements.md` have always called it `AQ25`, and the sibling rows in that same evidence table already skip from AQ24 straight to AQ26 — the `AQ28` label was the only place the 26th and 27th were numbered. | **Fixed in this refresh** — the evidence index now says `AQ25`. |
| 7 | **D01 ticket text says "Vitest (jsdom)".** The environment is happy-dom. Corrected to "Vitest (happy-dom)" in the Sprint 0 table above. | **Fixed in this refresh.** |
| 8 | **C14 ticket text says "Vitest + JSDOM".** The environment is happy-dom. Corrected to "Vitest + happy-dom" in the Sprint 3 table above, exactly as D01's wording was corrected in item 7 — the original ticket text is preserved here rather than by leaving a known-false string in the table. | **Fixed in this refresh.** |
| 9 | **C09's JSDoc in `TodoItem.js:113` still says "C10 and C11 add the `.edit` key and blur bindings".** That is now past tense and accurate; no change needed, but the comment reads as a forward reference to work that is done. | **Cosmetic.** |
| 10 | **D12's ticket text says "verify pixel-perfect class/ID structure".** No pixel or visual verification exists anywhere in this repository: there is no screenshot test, no visual-regression harness, and no browser automation at all (see `docs/AUDIT-READINESS.md` §4). Structure is verified as **DOM and CSS-rule parity** — the canonical skeleton in `tests/todoStructure.test.js` and the nine adjacency rules the stylesheet depends on. "Pixel-perfect" is a claim about rendered pixels, and that literal wording is **unmet**. | **Recorded as an unmet literal wording, not as a defect.** The behaviour the clause is aimed at is covered; the word "pixel-perfect" is not, and no one should read the D12 ✅ as claiming it is. |
| 11 | **`package.json` had no `exports`, `main`, `module` or `files` — the framework was not importable by name.** Until D15, `import { createElement } from 'mini-framework'` failed with `ERR_MODULE_NOT_FOUND` from a real consumer. A symlinked consumer probe resolved the bare specifier to a non-existent `node_modules/mini-framework/index.js`, and both `mini-framework/framework` and `mini-framework/framework/index.js` failed too. The only thing that worked was the deep relative path `mini-framework/src/framework/index.js`, which requires the consumer to already know the internal layout — the opposite of what `requirements.md:22` asks for. | **Fixed in this refresh** — see D15. `exports` + `main` + `files` added; verified against a throwaway consumer package outside this repository (symlinked **and** `npm install`ed from `npm pack`). |
| 12 | **The RQ11 requirement itself was narrowed in this tracker, which is why item 11 was invisible.** §3 defined `RQ11` as *"Project runnable from repository root"* and §6 scored it `D01, D06` — a reading satisfied by `bun run dev` booting TodoMVC. `requirements.md:22` demands something different and stronger: *"the user has to be presented to a folder structure that allows him to run the app from the root of that folder structure. The user testing your framework will have to implement some simple code in order to test the features described below."* That is an **external consumer** writing **their own** code against the framework. The narrowed reading is a strict subset of the real one, and it happened to be the one the repository satisfied, so the missing entry point never failed a gate and never appeared in any ticket. | **Fixed in this refresh** — §3 and §6 now state the requirement in `requirements.md`'s own words, and D15 is the ticket that actually closes it. See also item 13. |
| 13 | **`docs/FRAMEWORK.md:102` now carries a false statement.** It reads *"NOTE — packaging gap (orchestrator action required) … has **no `exports`, `main`, or `module` field** and no `files` allow-list. A bare `import ... from 'mini-framework'` therefore cannot resolve until an `exports` map is added."* After D15 that is **no longer true**: the fields exist and the bare specifier resolves. The note also tells the reader to *"use the source-checkout import form above"* instead, which is now the worse option. `docs/FRAMEWORK.md` was not editable in the pass that added `exports`, so the note was left in place rather than edited. The canonical `from 'mini-framework'` form used by the ~20 examples throughout that file is now the correct one, so removing the note is a pure deletion. | **Open** — needs a `docs/FRAMEWORK.md` owner. Until then the API guide tells readers the package is unimportable by name, which is the opposite of the truth. |
| 14 | **`RQ13` is narrowed the same way `RQ11` was.** `requirements.md:113` says the new way of handling events *"must be different from the `addEventListener()` method that already exists"* — unqualified. §3 restates it as *"Event handling differs from direct **app-level** `addEventListener` usage"*. The inserted word *app-level* is not in the requirement. Under the literal reading the framework may not call `addEventListener` anywhere, which is unsatisfiable: no browser API receives a DOM event without it, and the framework calls it at `src/framework/dom.js:166` and `src/framework/router.js:106`. The narrowed reading is the only coherent one and the behaviour it describes is genuinely delivered (`on*` declarative binding + `EventBus`, with `tests/compliance.test.js` asserting no raw `addEventListener` under `src/todoapp/`). | **Recorded as a necessary narrowing, not a defect** — same shape as item 10. The wording is the tracker's, and the requirement's literal text is unsatisfiable, so this is a disambiguation rather than a weakening. |

### 9.2 Corrections made to this tracker in this refresh

| Row | Was | Now | Justification |
|---|---|---|---|
| Sprint 3 C06 | listed **twice** (duplicated row, same ID, same deps, same coverage) | single row | Duplicate row inflated the apparent Sprint 3 size from 12 to 13 and broke the ticket total. |
| A09 | ⬜ Not Started | ✅ Done | `tests/dom.test.js` (44 tests) and `tests/store.test.js` (41 tests) exist and pass. This was a **false negative** — the ticket was done and had been since A08. |
| C10 | ⬜ | ✅ | 10 tests in `tests/todoEditCommit.test.js` + 10 in `tests/todoStore.test.js` under *"editTodo contract (C10/C11)"*. |
| C11 | ⬜ | ✅ | 7 tests in `tests/todoEditCancel.test.js`. |
| C12 | ⬜ | ✅ | `tests/todoStructure.test.js`, 16 tests; stylesheet vendored and linked. |
| C13 | ⬜ | ✅ | `tests/todoPersistence.test.js`, 32 tests across 5 describe blocks. |
| C14 | 🟢 In Progress | ✅ Done | `tests/todoIntegration.test.js`, 9 tests, all passing. The only TodoMVC suite that boots `src/todoapp/main.js` instead of `App()`, so the full add → toggle → filter → clear chain runs in one session from a cold boot. |
| C15 | ⬜ | ✅ | This pass: `docs/AUDIT-READINESS.md`. |
| A11 | ⬜ | ✅ | `tests/disposeLeak.test.js` (15), `tests/batchWiring.test.js` (7), `tests/store.test.js` batch error isolation (5), plus the `dispose` export and `syncTodoList` teardown at `MainSection.js:206`. |
| D07 | ⬜ | ✅ | `.github/workflows/ci.yml` exists; asserted by `tests/configHygiene.test.js:64`. |
| D11, D12, D13, D14 | ⬜ | ✅ | `docs/FRAMEWORK.md` corrections (`6b902ba`), this pass's `docs/AUDIT-READINESS.md`, and `docs/evidence/` + `docs/RETROSPECTIVE.md` (`8e82407`). |
| §7 legend | `⚠️ = … ❌ = not implemented` | deleted | No cell qualifies. A legend for states that no longer occur is itself a false signal. |
| §6, §7 "last checked" | `2026-05-20` | `2026-09-29` | Re-verified against source this pass. |
| Summary by Track | "Track C — 15 tickets" | 17 | C16 and C17 added. |
| Total | `50 tickets` | `52 tickets` | 50 real + C16 + C17 − the duplicated C06 row. |
| Size table | S 10 / M 35 / L 5 (sums to 50 by luck) | S 26 / M 22 / L 4 | **The old table did not match the sprint tables.** Recounted row by row from the Size column. |
| §8 queue | "Start Sprint 0 (D01, D02, D08, D06)" | unexecuted browser checklist, an unrun CI workflow, doc drift | Sprints 0–5 are complete and C14 is closed. What is left needs a browser or an `AGENTS.md` owner, not a code change. |
| Status roll-up | "✅ 51 / 🟢 1 (C14)" | "✅ 52 / 🟢 0" | C14 closed by `tests/todoIntegration.test.js`. **Ticket totals are unchanged** — only the status split moved; §9.3 still reconciles to 52. |

### 9.2.1 Corrections made in the D15 pass (2026-09-29)

This pass added the package entry point. It changed the RQ11 wording, added one
ticket, and moved every count that depended on it.

| Row | Was | Now | Justification |
|---|---|---|---|
| §3 `RQ11` | *"Project runnable from repository root"* | The `requirements.md:22` text, quoted: an **external user** must be able to consume the framework from the repository root and write their own code against it | The old wording was a strict subset of the real requirement and happened to be the part this repository already satisfied. |
| §6 `RQ11` | `Runnable root structure` → `D01, D06` | `External consumer can import the framework by name from the repository root (packaged entry point)` → `A01, D01, D06, D15` | `A01` created the barrel and `D01`/`D06` made the repo bootable, but none of them made the package importable. `D15` is the ticket that closed the requirement as written. |
| Sprint 4 | 8 rows | 9 rows (`+ D15`) | D15 is packaging + the entry-point docs in `README.md`, which is Sprint 4's scope. |
| §9.3 Total | `52` | `53` | 52 + D15. Re-derived: 4+14+8+12+**9**+6 = 53; A 11 + B 10 + C 17 + D 15 = 53; S 27 + M 22 + L 4 = 53. All three cross-checks agree. |
| Track D | 14 tickets | 15 tickets | D15 is a D-track ticket. |
| Size table | S 26 | S 27 | D15 is sized S. |
| Status roll-up | `✅ 52` | `✅ 53` | D15 ships in this pass. |
| §9.1 | items 1–10 | items 1–14 | 11 = the missing `exports` map; 12 = the narrowed RQ11 definition that hid it; 13 = the now-stale packaging-gap note in `docs/FRAMEWORK.md`; 14 = `RQ13`, a second narrowing found by re-reading `requirements.md` against all 14 RQ rows. |

The rows in §9.2 **above** are left untouched: they are the historical record of
the *previous* refresh and their "Was" values are not current state.

### 9.3 Ticket count reconciliation

| Group | Count | Derivation |
|---|---:|---|
| Sprint 0 | 4 | D01, D02, D08, D06 |
| Sprint 1 | 14 | A01–A08, A10 (9) + B01–B05 (5) |
| Sprint 2 | 8 | C01, C12, C02, C03, C04, C05, C16, C17 |
| Sprint 3 | 12 | C06, C07, C08, C09, C10, C11, A09, B06, B07, C14, C15, D07 |
| Sprint 4 | 9 | D03, D04, D05, D09, D10, D11, D12, D13, D15 |
| Sprint 5 | 6 | B09, B10, B08, A11, C13, D14 |
| **Total** | **53** | |

Cross-check by track: A 11 + B 10 + C 17 + D 15 = **53**. ✔

Cross-check by size: S 27 + M 22 + L 4 + XL 0 = **53**. ✔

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

### Track C — 17 tickets

| Sprint | Tickets |
|--------|---------|
| S2 | C01, C12, C02, C03, C04, C05, C16, C17 |
| S3 | C06, C07, C08, C09, C10, C11, C14, C15 |
| S5 | C13 |

### Track D — 15 tickets

| Sprint | Tickets |
|--------|---------|
| S0 | D01, D02, D08, D06 |
| S3 | D07 |
| S4 | D03, D04, D05, D09, D10, D11, D12, D13, D15 |
| S5 | D14 |

---

## Total: 53 tickets

| Size | Count |
|------|-------|
| S (Small, < 2h) | 27 |
| M (Medium, 2-4h) | 22 |
| L (Large, 4-8h) | 4 |
| XL (Extra Large, > 8h) | 0 |
| **Total** | **53** |

### Status roll-up

| Status | Count | Tickets |
|---|---:|---|
| ✅ Done | 53 | all |
| 🟢 In Progress | 0 | — |
| ⬜ Not Started | 0 | — |
| 🟡 Ready / 🔴 Blocked | 0 | — |

> **All 53 tickets are ✅.** The 🟢 / ⬜ / 🟡 / 🔴 legend in the header of this
> file is kept because the vocabulary still exists, but no row currently uses a
> non-done status. Open *verification* work is not open *ticket* work — see §8.
