# mini-framework Ticket Tracker

Last refreshed: 2026-04-16

## 1) Scope Contract

This tracker is requirements-first and audit-first.

Execution order is strict:

1. `docs/requirements.md`
2. `docs/audit.md`
3. TodoMVC compliance
4. Framework optimization and optional Bomberman-readiness extensions

Bomberman implementation itself is out of scope for repository acceptance.

---

## 2) Ticket Naming and 4 Tracks

Ticket naming is simplified to `<Track><Number>`.

- Track A: Framework Core (DOM + state)
- Track B: Router + Events + ECS extension points
- Track C: TodoMVC application
- Track D: Infra, tests, docs, and verification gates

Status legend:

- `BLOCKED`
- `READY`
- `IN-PROGRESS`
- `DONE`

---

## 3) Requirement and Audit IDs

### Requirements IDs (from `docs/requirements.md`)

- `RQ1`: Framework (not library-style only), inversion-of-control intent
- `RQ2`: DOM abstraction implemented
- `RQ3`: Routing system implemented
- `RQ4`: State management implemented
- `RQ5`: Event handling implemented
- `RQ6`: TodoMVC implemented with functional parity
- `RQ7`: Documentation is markdown
- `RQ8`: Documentation explains framework features
- `RQ9`: Documentation includes create element / add attrs / create event / nest examples
- `RQ10`: Documentation explains why framework works
- `RQ11`: Root-folder runnable project structure
- `RQ12`: No prohibited frameworks/libraries (`React`, `Angular`, `Vue`, etc.)
- `RQ13`: Event strategy is different from direct `addEventListener` usage in app code
- `RQ14`: TodoMVC includes required hidden classes/IDs/structure details

### Audit IDs (from `docs/audit.md`)

- `AQ1`: No high-level framework used
- `AQ2`: Documentation is markdown
- `AQ3`: Documentation includes top-level feature overview
- `AQ4`: Documentation includes required examples
- `AQ5`: Documentation explains how framework works
- `AQ6`: TodoMVC contains required elements
- `AQ7`: Classes/IDs match TodoMVC examples
- `AQ8`: Add todo works
- `AQ9`: Footer appears after adding todo
- `AQ10`: Check/uncheck works
- `AQ11`: Remove todo works
- `AQ12`: Active filter shows unchecked only
- `AQ13`: Completed filter shows checked only
- `AQ14`: Clear completed button appears when needed
- `AQ15`: Clear completed removes checked only
- `AQ16`: URL changes on Active/Completed
- `AQ17`: Counter updates correctly
- `AQ18`: Double-click edit works
- `AQ19`: Good practices check
- `AQ20`: Bonus performance similarity
- `AQ21`: Bonus DOM handling ergonomics
- `AQ22`: Bonus routing ergonomics
- `AQ23`: Bonus runtime efficiency
- `AQ24`: Bonus asynchronicity usage
- `AQ25`: Bonus overall quality
- `AQ26`: Social learning retrospective
- `AQ27`: Social recommendation retrospective

---

## 4) Backlog by Track

### Track A — Framework Core

| ID | Ticket | Status | Depends On | Coverage |
|---|---|---|---|---|
| A1 | Create `src/framework/` base modules and barrel export skeleton | READY | D1 | RQ11 |
| A2 | Implement `createElement(tag, attrs, ...children)` with nested children, arrays, text nodes, and attributes | READY | A1 | RQ2, AQ6, AQ7 |
| A3 | Implement `mount(el, container)` helper for root composition | READY | A2 | RQ2 |
| A4 | Implement `createSignal(initialValue)` getter/setter API | READY | A1 | RQ4 |
| A5 | Implement `createEffect(fn)` with dependency tracking and localized updates | READY | A4 | RQ4 |
| A6 | Implement `createStore(initialState)` shared state helper (optional API over signals) | READY | A4 | RQ4 |
| A7 | Bind reactive text/attribute updates from signals to real DOM nodes | READY | A2, A5 | RQ2, RQ4 |
| A8 | Implement app bootstrap contract for framework-driven composition flow | READY | A2, A5 | RQ1 |
| A9 | Add unit tests for DOM + state APIs (`dom.test.js`, `store.test.js`) | READY | A2..A8 | RQ2, RQ4, AQ19 |
| A10 | Add framework usage smoke test demonstrating framework controls render lifecycle | READY | A8 | RQ1 |
| A11 | Add performance-oriented no-allocation checks for signal hot paths (non-blocking bonus) | READY | A9 | AQ20, AQ23 |

### Track B — Router, Events, ECS Extension

| ID | Ticket | Status | Depends On | Coverage |
|---|---|---|---|---|
| B1 | Implement `EventBus` with `on/off/emit` | READY | A1 | RQ5 |
| B2 | Implement declarative DOM event handling via `on*` attrs in framework DOM layer | READY | A2 | RQ5, RQ13 |
| B3 | Implement `createRouter(routes)` hash-based router (`start`, `navigate`) | READY | A1 | RQ3 |
| B4 | Implement router-to-state synchronization helpers for app state updates | READY | B3, A6 | RQ3, RQ4 |
| B5 | Add URL normalization + unknown-route fallback behavior | READY | B3 | RQ3 |
| B6 | Add router tests (`router.test.js`) | READY | B3..B5 | RQ3, AQ16, AQ19 |
| B7 | Add events tests (`events.test.js`) including declarative binding coverage | READY | B1, B2 | RQ5, RQ13, AQ19 |
| B8 | Add async event/state batching option for bulk updates (bonus) | READY | B1..B4 | AQ24 |
| B9 | Implement optional ECS loop helpers (`ecs.js`: fixed update + render hooks) for downstream apps | READY | A1 | AQ20, AQ23 |
| B10 | Add ECS tests (`ecs.test.js`) for deterministic timestep behavior | READY | B9 | AQ20, AQ23 |

### Track C — TodoMVC Application

| ID | Ticket | Status | Depends On | Coverage |
|---|---|---|---|---|
| C1 | Create TodoMVC app shell with exact structure (`.todoapp`, `.header`, `.main`, `.footer`, `.info`) | READY | A2, A3, D1 | RQ6, RQ14, AQ6, AQ7 |
| C2 | Implement Todo state model and action layer (`add`, `toggle`, `remove`, `edit`, `clear`, `toggleAll`) | READY | A4, A6 | RQ6 |
| C3 | Add todo on Enter in `.new-todo` and clear input | READY | C1, C2, B2 | AQ8 |
| C4 | Toggle and remove flows (`.toggle`, `.destroy`) | READY | C1, C2, B2 | AQ10, AQ11 |
| C5 | Footer visibility and active todo counter | READY | C1, C2 | AQ9, AQ17 |
| C6 | Filter links (All/Active/Completed) and selected state | READY | C1, C2, B3 | AQ12, AQ13 |
| C7 | URL synchronization with filter selection | READY | C6, B4 | AQ16 |
| C8 | Clear completed visibility + clear behavior | READY | C2, C6 | AQ14, AQ15 |
| C9 | Edit mode on label double-click (`.editing`) and focus management | READY | C1, C2, B2 | AQ18 |
| C10 | Edit commit rules (Enter/blur, trim, delete if empty) | READY | C9 | AQ18 |
| C11 | Edit cancel rules (Escape restores previous value) | READY | C9 | AQ18 |
| C12 | Integrate TodoMVC-compatible CSS and required class naming rules | READY | C1 | RQ14, AQ7 |
| C13 | Optional localStorage persistence (bonus) | READY | C2 | AQ25 |
| C14 | Add full TodoMVC integration tests covering AQ8..AQ18 and selector-level structure checks | READY | C1..C12 | AQ6..AQ18 |
| C15 | Add manual audit checklist script/notes for browser verification flow | READY | C14 | AQ6..AQ18 |

### Track D — Infra, Docs, Testing, Verification Gates

| ID | Ticket | Status | Depends On | Coverage |
|---|---|---|---|---|
| D1 | Bootstrap root project (`package.json`, scripts, Vite, Vitest, Biome, directories) | READY | - | RQ11 |
| D2 | Enforce zero runtime dependencies and prohibited-framework guard checks | READY | D1 | RQ12, AQ1 |
| D3 | Ensure framework docs stay in markdown and include top-level feature overview | READY | - | RQ7, RQ8, AQ2, AQ3 |
| D4 | Ensure docs include required examples: create element, add attrs, create event, nest | READY | D3 | RQ9, AQ4 |
| D5 | Ensure docs explain framework behavior and rationale clearly | READY | D3 | RQ10, AQ5 |
| D6 | README + runbook must include install/dev/test/lint/build commands | READY | D1 | RQ11, AQ19 |
| D7 | Add cross-module unit test gate (`bun test`) to include framework and Todo suites | READY | A9, B6, B7, C14 | AQ19 |
| D8 | Add lint/format gate (`bun run lint`) and coding-practices checklist | READY | D1 | AQ19 |
| D9 | Add requirements coverage matrix maintenance task (keep this file in sync) | READY | - | RQ1..RQ14 |
| D10 | Add Gate G1 execution checklist (Framework Core complete) | READY | A1..A10, B1..B7 | RQ1..RQ5 |
| D11 | Add Gate G2 execution checklist (Documentation complete) | READY | D3..D6 | RQ7..RQ10, AQ2..AQ5 |
| D12 | Add Gate G3 execution checklist (TodoMVC structure + behavior complete) | READY | C1..C15 | RQ6, RQ14, AQ6..AQ18 |
| D13 | Add Gate G4 execution checklist (Basic quality and no-framework compliance) | READY | D2, D7, D8 | AQ1, AQ19 |
| D14 | Add Gate G5 optional checklist (Bonus + social evidence) | READY | A11, B8..B10, C13 | AQ20..AQ27 |

---

## 5) Verification Gates

All required gates must pass in order before repository can be marked audit-ready.

### Gate G1 — Framework Core Gate (Required)

Pass criteria:

- Track A core APIs complete (`A2..A8`)
- Track B core APIs complete (`B1..B5`)
- Unit tests green for framework modules (`A9`, `B6`, `B7`)

Evidence:

- `bun test` passes for framework modules
- `src/framework/` exports match documented API surface

### Gate G2 — Documentation Gate (Required)

Pass criteria:

- Markdown docs present and complete (`D3..D5`)
- Required examples present and reviewed
- README runbook and usage commands validated (`D6`)

Evidence:

- Doc review checklist signed
- Example snippets match current framework API

### Gate G3 — TodoMVC Functional Gate (Required)

Pass criteria:

- TodoMVC DOM structure and selectors match expected skeleton (`C1`, `C12`)
- All functional behaviors pass (`C3..C11`)
- Integration tests cover AQ6..AQ18 (`C14`)
- Manual checklist executed once in browser (`C15`)

Evidence:

- Passing integration test run
- Manual verification log of AQ6..AQ18

### Gate G4 — Compliance Quality Gate (Required)

Pass criteria:

- No prohibited frameworks in source/dependencies (`D2`)
- Basic quality and lint checks pass (`D8`)
- Overall test pass (`D7`)

Evidence:

- Dependency report and source grep checks
- `bun run lint` and `bun test` pass logs

### Gate G5 — Bonus and Retrospective Gate (Optional)

Pass criteria:

- Optional performance/asynchronicity improvements validated (`A11`, `B8..B10`)
- Optional persistence and quality notes (`C13`)
- Social retrospective prompts answered (`AQ26`, `AQ27`)

Evidence:

- Benchmark notes
- Retrospective notes

---

## 6) Requirements Coverage Matrix

| Requirement ID | Requirement | Tickets | Gate |
|---|---|---|---|
| RQ1 | Framework inversion-of-control intent | A8, A10, D9 | G1 |
| RQ2 | DOM abstraction | A2, A3, A7, A9 | G1 |
| RQ3 | Routing system | B3, B4, B5, B6 | G1 |
| RQ4 | State management | A4, A5, A6, A7, C2 | G1 |
| RQ5 | Event handling | B1, B2, B7 | G1 |
| RQ6 | TodoMVC project | C1..C11, C14, C15 | G3 |
| RQ7 | Docs in markdown | D3 | G2 |
| RQ8 | Feature explanation in docs | D3 | G2 |
| RQ9 | Required code examples in docs | D4 | G2 |
| RQ10 | Explain why framework works | D5 | G2 |
| RQ11 | Runnable root structure | D1, D6 | G4 |
| RQ12 | No forbidden frameworks | D2 | G4 |
| RQ13 | Event handling differs from direct app-level addEventListener usage | B2, B7 | G1 |
| RQ14 | TodoMVC classes/IDs/hidden structure correctness | C1, C12, C14 | G3 |

---

## 7) Audit Coverage Matrix

| Audit ID | Audit Check | Tickets | Gate |
|---|---|---|---|
| AQ1 | No high-level framework used | D2 | G4 |
| AQ2 | Docs are markdown | D3 | G2 |
| AQ3 | Top-level framework overview present | D3 | G2 |
| AQ4 | Required examples present | D4 | G2 |
| AQ5 | Docs explain how framework works | D5 | G2 |
| AQ6 | TodoMVC contains expected elements | C1, C14, C15 | G3 |
| AQ7 | Classes/IDs correspond to examples | C1, C12, C14, C15 | G3 |
| AQ8 | Add todo works | C3, C14 | G3 |
| AQ9 | Footer appears when adding todo | C5, C14 | G3 |
| AQ10 | Check/uncheck works | C4, C14 | G3 |
| AQ11 | Remove todo works | C4, C14 | G3 |
| AQ12 | Active filter works | C6, C14 | G3 |
| AQ13 | Completed filter works | C6, C14 | G3 |
| AQ14 | Clear completed appears | C8, C14 | G3 |
| AQ15 | Clear completed removes checked only | C8, C14 | G3 |
| AQ16 | URL changes on Active/Completed | C7, C14 | G3 |
| AQ17 | Counter updates correctly | C5, C14 | G3 |
| AQ18 | Double-click edit works | C9, C10, C11, C14 | G3 |
| AQ19 | Good practices | A9, B6, B7, D7, D8 | G4 |
| AQ20 | Bonus performance similarity | A11, B9, B10 | G5 |
| AQ21 | Bonus better DOM handling ergonomics | A2, A7, D4 | G5 |
| AQ22 | Bonus better routing ergonomics | B3, B4, B6 | G5 |
| AQ23 | Bonus efficient runtime behavior | A11, B8, B9 | G5 |
| AQ24 | Bonus asynchronicity usage | B8 | G5 |
| AQ25 | Bonus overall quality perception | C13, D14 | G5 |
| AQ26 | Social learning retrospective | D14 | G5 |
| AQ27 | Social recommendation retrospective | D14 | G5 |

---

## 8) Dependency Flow

1. D1 -> A1/B1/B3/C1
2. A core + B core -> C feature tickets
3. A/B/C test tickets -> D7/D8
4. D2..D6 + D7..D8 -> G1..G4 gate execution
5. Optional bonus tickets -> G5

No optional ticket may block G1..G4 completion.

---

## 9) Immediate Next Work Queue

1. Start D1, D2, D7, D8 foundation tasks.
2. Start A2, A4, A5, B1, B3 core APIs.
3. Build C1 shell immediately after core DOM mount is ready.
4. Add C14 integration tests as soon as first Todo flow works.

This tracker now explicitly covers all listed requirements and audit checks with ticket ownership, tests, and verification gates.
