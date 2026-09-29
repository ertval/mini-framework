# Product Requirements Document — mini-framework

> Version 1.1 · Date 2026-04-16 · Status Draft

## 1. Executive Summary

Build a zero-dependency JavaScript mini-framework that satisfies this repository scope:

- docs/requirements.md
- docs/audit.md

The project must deliver:

1. DOM abstraction
2. Routing
3. State management
4. Event handling
5. A fully compliant TodoMVC application
6. Documentation that allows an auditor to use the framework without external guidance

The framework should also be designed to perform well under high-frequency workloads (for example games/simulations), but implementing any specific downstream application is out of scope for this repository.

## 2. Goals and Non-Goals

### 2.1 Goals

| ID | Goal |
|----|------|
| G1 | Provide a declarative API for creating and nesting DOM elements in JavaScript. |
| G2 | Provide fine-grained state updates with createSignal/createEffect and optional createStore helpers. |
| G3 | Provide hash-based routing synchronized with app state. |
| G4 | Provide framework-level event handling that is distinct from direct addEventListener usage in app code. |
| G5 | Deliver TodoMVC behavior and structure compliance with audit checklist. |
| G6 | Keep runtime dependencies at zero. |
| G7 | Keep architecture extensible for downstream performance-heavy apps. |

### 2.2 Non-Goals

- Implementing any specific game/application in this repository, including the Bomberman project described in `docs/bomberman/`. Those files are downstream design notes, retained only as optimization guidance; they are not specifications this repository implements and nothing in them is delivered here. See [docs/bomberman/bomberman-bonus-gate.md](bomberman/bomberman-bonus-gate.md) for the claim-by-claim status.
- SSR
- TypeScript migration
- Legacy browser support

## 3. Architecture Overview

```text
┌──────────────────────────────────────────────────────┐
│                  User Application                     │
│                  (TodoMVC in this repo)               │
├──────────────────────────────────────────────────────┤
│                mini-framework API                     │
│  ┌────────────┐ ┌────────┐ ┌──────────┐ ┌──────────┐ │
│  │ DOM API    │ │ Router │ │ Signals  │ │ EventBus │ │
│  │ createElement│        │ │ + Store  │ │          │ │
│  └─────┬──────┘ └───┬────┘ └────┬─────┘ └────┬─────┘ │
│        │             │           │             │       │
│  ┌─────▼─────────────▼───────────▼─────────────▼────┐ │
│  │                Real DOM Runtime                   │ │
│  └───────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────┘
```

Optional extension for downstream projects:

- `ecs.js` for a fixed-step loop (`createLoop`) and an entity/component/system container (`ECSWorld`)
- The render-intent **commit phase** is a consumer-side pattern, not a framework deliverable. See [docs/HIGH-FREQUENCY-ARCHITECTURE.md](HIGH-FREQUENCY-ARCHITECTURE.md) and [docs/bomberman/bomberman-bonus-gate.md](bomberman/bomberman-bonus-gate.md). The framework provides no commit helper, no render-intent queue, and no object pool.

## 4. Detailed Requirements

### 4.1 DOM Abstraction

| ID | Requirement | Priority |
|----|-------------|----------|
| DOM-1 | createElement(tag, attrs, ...children) creates real DOM nodes. | P0 |
| DOM-2 | Support nested children, text nodes, and arrays of children. | P0 |
| DOM-3 | Support standard attributes, `class`/`className`, and a `style` object; `null`/`undefined`/`false` remove an attribute. | P0 |
| DOM-4 | Support declarative DOM events via on* attributes. | P0 |
| DOM-5 | Provide mount helper to attach root element to container. | P0 |
| DOM-6 | Provide createApp({ root, container }) with unmount(), plus dispose(node), to stop reactive effects on teardown. | P0 |

### 4.2 State Management

| ID | Requirement | Priority |
|----|-------------|----------|
| STA-1 | createSignal(initialValue) returns getter/setter pair. | P0 |
| STA-2 | createEffect(fn) tracks dependencies and reruns on updates. | P0 |
| STA-3 | Optional createStore helper can expose shared state APIs. | P1 |
| STA-4 | Updates should be fine-grained and avoid unnecessary full-tree rerenders. | P0 |
| STA-5 | batch(fn) coalesces effect notifications into one microtask commit. | P1 |

### 4.3 Routing

| ID | Requirement | Priority |
|----|-------------|----------|
| RTR-1 | createRouter(routes) supports hash routes. | P0 |
| RTR-2 | router.start() handles initial route and hashchange updates. | P0 |
| RTR-3 | ~~router.navigate(path) supports programmatic navigation.~~ **Not implemented — deferred.** `createRouter` returns exactly `{ start, stop }` (`src/framework/router.js:11`); there is no `navigate` method. The implemented equivalent is to write the hash directly (`location.hash = '#/active'`) and let `start()`'s `hashchange` listener dispatch the route, or to call a signal setter and update the URL. Tracked as a downstream wish, not a delivered requirement. | P1 (deferred) |

### 4.4 Event Handling

| ID | Requirement | Priority |
|----|-------------|----------|
| EVT-1 | EventBus with on/off/emit APIs. | P0 |
| EVT-2 | Declarative on* handlers supported for DOM nodes. | P0 |
| EVT-3 | Common events supported: click, dblclick, keydown, keyup, input, change, submit, blur, focus. | P0 |

### 4.5 TodoMVC

TodoMVC is mandatory and must pass docs/audit.md checks.

| ID | Requirement | Priority |
|----|-------------|----------|
| TODO-1 | Correct TodoMVC DOM skeleton, classes, ids. | P0 |
| TODO-2 | Add/toggle/delete/edit flows are compliant. | P0 |
| TODO-3 | Footer/counter/filter/clear-completed behaviors are compliant. | P0 |
| TODO-4 | URL hash sync for all/active/completed. | P0 |

### 4.6 Documentation

| ID | Requirement | Priority |
|----|-------------|----------|
| DOC-1 | docs/FRAMEWORK.md exists and is Markdown. | P0 |
| DOC-2 | Includes top-level feature overview. | P0 |
| DOC-3 | Includes examples for create element, add attributes, create event, nest elements. | P0 |
| DOC-4 | Explains how and why the framework works. | P0 |

## 5. Technology Constraints

| Concern | Decision |
|---------|----------|
| Runtime | Bun |
| Language | ES2026+ JavaScript |
| Modules | Native ESM |
| Runtime dependencies | None |
| Tooling | Vite 6, Vitest, Biome |

## 6. Repository Structure

```text
mini-framework/
├── docs/
│   ├── requirements.md
│   ├── audit.md
│   ├── PRD.md
│   ├── SDS.md
│   ├── FRAMEWORK.md
│   ├── HIGH-FREQUENCY-ARCHITECTURE.md (downstream optimization notes)
│   └── bomberman/ (downstream design notes, outside this repo's deliverables)
├── src/
│   ├── framework/
│   │   ├── dom.js
│   │   ├── store.js
│   │   ├── router.js
│   │   ├── events.js
│   │   ├── app.js
│   │   ├── ecs.js
│   │   └── index.js
│   └── todoapp/
├── tests/
└── README.md
```

There is **no** `src/framework/component.js` and no `Component` base class. Components are plain functions returning a DOM node built with `createElement`; lifecycle comes from `createApp({ root, container }).unmount()` and `dispose(node)`. See [docs/SDS.md](SDS.md) §2.5.

## 7. Acceptance and Audit Mapping

The primary acceptance gate is docs/audit.md. This PRD maps to the same categories:

- Framework implementation constraints
- Documentation quality
- TodoMVC behavior and structure compliance
- Code quality and performance bonus questions

## 8. Risks and Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| Signal lifecycle leaks | High | Stop effects through the real lifecycle paths: `createApp().unmount()`, `dispose(node)`, and `registerEffect(element, stop)` for effects created outside `createElement`. Covered by `tests/disposeLeak.test.js`. |
| TodoMVC DOM mismatch | High | Use strict selector-level test coverage. |
| Performance regressions | Medium | Avoid unnecessary allocations in hot paths. There is **no benchmark harness in this repository** — the audit's performance questions are answered by manual DevTools inspection, and this document does not claim measured numbers. |

## 9. Success Metrics

1. All mandatory audit questions are pass.
2. TodoMVC behavior matches expected reference implementation.
3. Auditors can understand and use the framework from docs alone.
4. Framework remains suitable for downstream high-frequency workloads without changing core API contracts.
