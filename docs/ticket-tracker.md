# mini-framework Ticket Tracker

Last refreshed: 2026-04-16

## 1) Scope Contract

This tracker is requirements-first and audit-first.

Execution order is strict:

1. `docs/requirements.md`
2. `docs/audit.md`
3. TodoMVC compliance
4. Generic high-frequency application readiness (optional, non-blocking)

This repository does not implement any single downstream application as a required deliverable.

---

## 2) Ticket Naming and Tracks

Ticket naming uses `<Track><Number>`.

- Track A: Framework Core (DOM + State)
- Track B: Router + Events + ECS Extension
- Track C: TodoMVC Application
- Track D: Infra + Docs + Tests + Gates

Status legend:

- `BLOCKED`
- `READY`
- `IN-PROGRESS`
- `DONE`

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
- `AQ18`: Double-click edit works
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

## 4) Backlog in Dependency Phase Order

Tickets are ordered by completion phase and dependency flow, not by track section.

### Phase 0 - Bootstrap and Guardrails

| Seq | ID | Track | Ticket | Status | Depends On | Coverage |
|---|---|---|---|---|---|---|
| P0-1 | D1 | D | Bootstrap root project (`package.json`, scripts, Vite, Vitest, Biome, directories) | READY | - | RQ11 |
| P0-2 | D2 | D | Enforce zero runtime dependencies and prohibited-framework checks | READY | D1 | RQ12, AQ1 |
| P0-3 | D8 | D | Add lint/format gate (`bun run lint`) and good-practices checklist | READY | D1 | AQ19 |
| P0-4 | D6 | D | Ensure README/runbook includes install/dev/test/lint/build commands | READY | D1 | RQ11, AQ19 |

### Phase 1 - Framework Core APIs

| Seq | ID | Track | Ticket | Status | Depends On | Coverage |
|---|---|---|---|---|---|---|
| P1-1 | A1 | A | Create `src/framework/` base modules and barrel export skeleton | READY | D1 | RQ11 |
| P1-2 | A2 | A | Implement `createElement(tag, attrs, ...children)` (children arrays/text/attrs/events support) | READY | A1 | RQ2, AQ6, AQ7 |
| P1-3 | A3 | A | Implement `mount(el, container)` helper | READY | A2 | RQ2 |
| P1-4 | A4 | A | Implement `createSignal(initialValue)` getter/setter | READY | A1 | RQ4 |
| P1-5 | A5 | A | Implement `createEffect(fn)` dependency tracking | READY | A4 | RQ4 |
| P1-6 | A6 | A | Implement optional `createStore(initialState)` helper | READY | A4 | RQ4 |
| P1-7 | A7 | A | Bind reactive text/attributes to real DOM updates | READY | A2, A5 | RQ2, RQ4 |
| P1-8 | B1 | B | Implement `EventBus` (`on/off/emit`) | READY | A1 | RQ5 |
| P1-9 | B2 | B | Implement declarative `on*` event handling in DOM layer | READY | A2 | RQ5, RQ13 |
| P1-10 | B3 | B | Implement `createRouter(routes)` (`start`, `navigate`) | READY | A1 | RQ3 |
| P1-11 | B4 | B | Implement router-to-state synchronization helpers | READY | B3, A6 | RQ3, RQ4 |
| P1-12 | B5 | B | Add URL normalization + unknown-route fallback behavior | READY | B3 | RQ3 |
| P1-13 | A8 | A | Implement framework-driven bootstrap contract (inversion-of-control demonstration) | READY | A2, A5 | RQ1 |
| P1-14 | A10 | A | Add smoke test proving framework controls render lifecycle | READY | A8 | RQ1 |

### Phase 2 - TodoMVC Structure and Core Behaviors

| Seq | ID | Track | Ticket | Status | Depends On | Coverage |
|---|---|---|---|---|---|---|
| P2-1 | C1 | C | Create TodoMVC shell with exact required structure (`.todoapp`, `.header`, `.main`, `.footer`, `.info`) | READY | A2, A3, D1 | RQ6, RQ14, AQ6, AQ7 |
| P2-2 | C12 | C | Integrate TodoMVC-compatible CSS and class naming constraints | READY | C1 | RQ14, AQ7 |
| P2-3 | C2 | C | Implement todo state/action layer (`add`, `toggle`, `remove`, `edit`, `clear`, `toggleAll`) | READY | A4, A6 | RQ6 |
| P2-4 | C3 | C | Add todo on Enter and clear input | READY | C1, C2, B2 | AQ8 |
| P2-5 | C4 | C | Toggle and remove flows (`.toggle`, `.destroy`) | READY | C1, C2, B2 | AQ10, AQ11 |
| P2-6 | C5 | C | Footer visibility and active counter | READY | C1, C2 | AQ9, AQ17 |

### Phase 3 - TodoMVC Filters, Editing, URL, and Tests

| Seq | ID | Track | Ticket | Status | Depends On | Coverage |
|---|---|---|---|---|---|---|
| P3-1 | C6 | C | Implement All/Active/Completed filters and selected state | READY | C1, C2, B3 | AQ12, AQ13 |
| P3-2 | C7 | C | Synchronize filter selection with URL hash | READY | C6, B4 | AQ16 |
| P3-3 | C8 | C | Implement clear-completed visibility and removal behavior | READY | C2, C6 | AQ14, AQ15 |
| P3-4 | C9 | C | Edit mode on label double-click (`.editing`) and focus rules | READY | C1, C2, B2 | AQ18 |
| P3-5 | C10 | C | Edit commit rules (Enter/blur, trim, delete on empty) | READY | C9 | AQ18 |
| P3-6 | C11 | C | Edit cancel rules (Escape restores previous value) | READY | C9 | AQ18 |
| P3-7 | A9 | A | Add DOM/state unit tests (`dom.test.js`, `store.test.js`) | READY | A2..A8 | RQ2, RQ4, AQ19 |
| P3-8 | B6 | B | Add router tests (`router.test.js`) | READY | B3..B5 | RQ3, AQ16, AQ19 |
| P3-9 | B7 | B | Add events tests (`events.test.js`) including declarative bindings | READY | B1, B2 | RQ5, RQ13, AQ19 |
| P3-10 | C14 | C | Add TodoMVC integration tests covering AQ8..AQ18 and selector checks | READY | C1..C12 | AQ6..AQ18 |
| P3-11 | C15 | C | Add manual browser audit checklist notes | READY | C14 | AQ6..AQ18 |
| P3-12 | D7 | D | Add cross-module test gate (`bun test`) for full suite | READY | A9, B6, B7, C14 | AQ19 |

### Phase 4 - Documentation Compliance and Required Gates

| Seq | ID | Track | Ticket | Status | Depends On | Coverage |
|---|---|---|---|---|---|---|
| P4-1 | D3 | D | Ensure framework docs are markdown with top-level feature overview | READY | - | RQ7, RQ8, AQ2, AQ3 |
| P4-2 | D4 | D | Ensure docs include required examples (element/attrs/event/nesting) | READY | D3 | RQ9, AQ4 |
| P4-3 | D5 | D | Ensure docs explain framework mechanics and rationale | READY | D3 | RQ10, AQ5 |
| P4-4 | D9 | D | Maintain requirements coverage matrix in this tracker | READY | - | RQ1..RQ14 |
| P4-5 | D10 | D | Execute Gate G1 checklist (Framework Core) | READY | Phase 1 complete | RQ1..RQ5 |
| P4-6 | D11 | D | Execute Gate G2 checklist (Documentation) | READY | D3..D6 | RQ7..RQ10, AQ2..AQ5 |
| P4-7 | D12 | D | Execute Gate G3 checklist (TodoMVC Functional) | READY | Phase 2 + Phase 3 complete | RQ6, RQ14, AQ6..AQ18 |
| P4-8 | D13 | D | Execute Gate G4 checklist (Compliance/Quality) | READY | D2, D7, D8 | AQ1, AQ19 |

### Phase 5 - Optional High-Frequency Workload Extensions

| Seq | ID | Track | Ticket | Status | Depends On | Coverage |
|---|---|---|---|---|---|---|
| P5-1 | B9 | B | Implement optional ECS loop helpers (`ecs.js`) for high-frequency workloads | READY | A1 | AQ20, AQ23 |
| P5-2 | B10 | B | Add ECS tests for deterministic timestep behavior | READY | B9 | AQ20, AQ23 |
| P5-3 | B8 | B | Add async event/state batching option for bulk updates | READY | B1..B4 | AQ24 |
| P5-4 | A11 | A | Add performance-oriented signal hot-path checks | READY | A9 | AQ20, AQ23 |
| P5-5 | C13 | C | Optional localStorage persistence | READY | C2 | AQ25 |
| P5-6 | D14 | D | Execute Gate G5 optional checklist (bonus + retrospective evidence) | READY | P5-1..P5-5 | AQ20..AQ27 |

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
| AQ26 | Social learning reflection | D14 | G5 |
| AQ27 | Social recommendation reflection | D14 | G5 |

---

## 8) Immediate Next Work Queue

1. Start Phase 0 (`D1`, `D2`, `D8`, `D6`).
2. Start Phase 1 core APIs (`A2`, `A4`, `A5`, `B1`, `B3`).
3. Build TodoMVC shell (`C1`) as soon as `A2` + `A3` are done.
4. Add integration tests (`C14`) as soon as first end-to-end todo flow is passing.

This tracker now keeps ticket IDs by track while ordering all work by dependency phase.
