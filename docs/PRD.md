# Product Requirements Document — mini-framework

> **Version** 1.0 · **Date** 2026-04-14 · **Status** Draft

---

## 1  Executive Summary

Build a **zero-dependency, modern JavaScript UI micro-framework & game engine** (codename **"mini"**) that ships five core capabilities — fine-grained reactive DOM abstraction, routing, state management (signals), event handling, and a high-performance ECS (Entity-Component-System) game loop. The project targets **ES2026+**. It draws ergonomic inspiration from Svelte and SolidJS (using fine-grained reactivity instead of a Virtual DOM) to ensure zero GC-jank and 60 FPS performance necessary for the included **Bomberman / Ms. Ghostman** multiplayer game, while still perfectly implementing a compliant **TodoMVC** demo application.

---

## 2  Goals & Non-Goals

### 2.1 Goals

| # | Goal |
|---|------|
| G1 | Provide a declarative, Signal-based reactive API for building UIs entirely in JS (no JSX, no Virtual DOM). |
| G2 | Implement fine-grained, surgical DOM updates to avoid GC pauses and frame drops. |
| G3 | Deliver a hash-based client-side router that synchronizes URL ↔ state. |
| G4 | Deliver a centralized, reactive signal store (single source of truth). |
| G5 | Offer a custom event system that wraps but is **not** `addEventListener`. |
| G6 | Provide a deterministic ECS Game Loop with batched DOM render-intents. |
| G7 | Ship a pixel-perfect TodoMVC clone and a 60 FPS Multiplayer Bomberman game. |
| G8 | Author clear, example-rich Markdown documentation so an auditor can use the framework cold. |
| G9 | Use **zero** external runtime dependencies (dev tooling like Vite is OK). |

### 2.2 Non-Goals

- Server-side rendering (SSR).
- TypeScript (vanilla JS only — keep the build chain minimal).
- Supporting IE/legacy browsers.
- Implementing a component file format (.svelte-like SFCs).

---

## 3  Architecture Overview

```
┌──────────────────────────────────────────────────────┐
│                  User Application                     │
│         (Bomberman Game / TodoMVC / any app)         │
├──────────────────────────────────────────────────────┤
│                mini-framework API                     │
│  ┌────────────┐ ┌────────┐ ┌───────┐ ┌────────────┐ │
│  │     DOM    │ │ Router │ │ Store │ │  EventBus  │ │
│  │ Abstraction│ │        │ │Signals│ │            │ │
│  └─────┬──────┘ └───┬────┘ └──┬────┘ └─────┬──────┘ │
│        │             │         │             │        │
│  ┌─────▼─────────────▼─────────▼─────────────▼──────┐│
│  │             Reactivity Engine (Signals)           ││
│  ├──────────────────────────────────────────────────┤│
│  │       ECS Game Loop & Render-Intent Batching      ││
│  └─────────────────────┬────────────────────────────┘│
│                        │                              │
│  ┌─────────────────────▼────────────────────────────┐│
│  │                 Real DOM                          ││
│  └───────────────────────────────────────────────────┘│
└──────────────────────────────────────────────────────┘
```

### 3.1 Module Map

| Module | File | Responsibility |
|--------|------|----------------|
| Module | File | Responsibility |
|--------|------|----------------|
| **dom** | `src/framework/dom.js` | `createElement`, direct element proxies, render-intent batching |
| **component** | `src/framework/component.js` | Base `Component` class with lifecycle hooks |
| **store** | `src/framework/store.js` | Fine-grained reactivity (Signals / Observables) |
| **router** | `src/framework/router.js` | Hash-based routing, URL ↔ state sync |
| **events** | `src/framework/events.js` | Custom `EventBus` (pub/sub) + declarative `on` helpers |
| **ecs** | `src/framework/ecs.js` | Fixed-step game simulation, systems, entities, components |
| **index** | `src/framework/index.js` | Public barrel export |

---

## 4  Detailed Requirements

### 4.1 DOM Abstraction (Reactive DOM without VDOM)

| ID | Requirement | Priority | Audit Ref |
|----|-------------|----------|-----------|
| DOM-1 | `createElement(tag, attrs, ...children)` returns a real DOM node or a reactive proxy, bypassing VDOM entirely. | P0 | Functional §3 |
| DOM-2 | Allow attaching Signals to attributes/text so that node updates happen directly without diffing trees. | P0 | — |
| DOM-3 | `mount(element, container)` appends rendered DOM into a container element. | P0 | — |
| DOM-4 | Support batched DOM updates via a Commit Phase (critical for Game 60 FPS). | P0 | Bonus §1 |
| DOM-5 | Maintain `ref` attributes so developers can grab DOM nodes immediately for ECS mutation. | P0 | Bonus §1 |
| DOM-6 | Support text nodes, nested children (arbitrary depth), and dynamic child lists (via fragments/arrays). | P0 | Functional §5 |
| DOM-7 | Attributes must include `class`, `id`, `type`, `placeholder`, `value`, `checked`, `style`, data-* attrs. | P0 | Functional §6 |
| DOM-8 | Boolean attributes (`checked`, `disabled`, `autofocus`) handled correctly. | P0 | Functional §6 |

### 4.2 Application Lifecycle

| ID | Requirement | Priority | Audit Ref |
|----|-------------|----------|-----------|
| APP-1 | `createApp({ root, container, store })` entry point that wires the store to the root component and initiates the reactive loop. | P0 | — |

### 4.2 Routing System

| ID | Requirement | Priority | Audit Ref |
|----|-------------|----------|-----------|
| RTR-1 | Hash-based routing (`#/`, `#/active`, `#/completed`). | P0 | Functional §12 |
| RTR-2 | `createRouter(routes)` accepts `{ path: handlerFn }` map. | P0 | — |
| RTR-3 | URL changes trigger state updates and re-renders. | P0 | Functional §12 |
| RTR-4 | Programmatic navigation via `router.navigate(path)`. | P1 | Bonus §3 |
| RTR-5 | `hashchange` listener handles browser Back/Forward. | P0 | — |

### 4.3 State Management

| ID | Requirement | Priority | Audit Ref |
|----|-------------|----------|-----------|
| STA-1 | `createSignal(initialValue)` returns a getter and setter for a reactive value. | P0 | — |
| STA-2 | `createStore(initialState)` creates a deep reactive object. | P0 | — |
| STA-3 | `createEffect(fn)` automatically tracks signal dependencies and runs when they change. | P0 | — |
| STA-4 | Fine-grained reactivity triggers targeted DOM updates instead of app-wide re-renders. | P0 | Functional §7-11 |
| STA-5 | Store instances can be shared flexibly across components. | P0 | Requirements §State |

### 4.4 ECS Game Engine (Bomberman specific)

| ID | Requirement | Priority | Audit Ref |
|----|-------------|----------|-----------|
| ECS-1 | Fixed-step simulation loop triggered by `requestAnimationFrame`. | P0 | — |
| ECS-2 | `World` instance containing Entities and Component registries. | P0 | Bomberman |
| ECS-3 | System registration and ordered deterministic updates. | P0 | Bomberman |
| ECS-4 | `RenderIntent` batching phase separate from the simulation phase to limit layout thrashing. | P0 | Bomberman |
| ECS-5 | WebSocket helper module for Multiplayer synchronization. | P0 | Bomberman |

### 4.4 Event Handling

| ID | Requirement | Priority | Audit Ref |
|----|-------------|----------|-----------|
| EVT-1 | Declarative event binding via VNode attrs: `{ onClick: fn }`. | P0 | Functional §4 |
| EVT-2 | Framework-level `EventBus` with `emit(event, data)`, `on(event, handler)`, `off(event, handler)`. | P0 | Requirements §Event |
| EVT-3 | Support standard DOM events: `click`, `dblclick`, `keydown`, `keyup`, `change`, `input`, `submit`, `blur`, `focus`. | P0 | Functional §4-11 |
| EVT-4 | Event delegation at the container level for list performance. | P1 | Bonus §1 |
| EVT-5 | Custom application-level events (e.g. `todo:added`). | P1 | — |

### 4.5 TodoMVC Application

> Must be a functional clone of [todomvc.com/examples/javascript-es6](https://todomvc.com/examples/javascript-es6/dist/)

| ID | Requirement | Priority | Audit Ref |
|----|-------------|----------|-----------|
| TODO-1 | Input field (`input.new-todo`) to add todos. | P0 | Functional §4 |
| TODO-2 | Display todo list (`ul.todo-list` inside `section.main`). | P0 | Functional §3 |
| TODO-3 | Each todo: `li` > `div.view` > `input.toggle[type=checkbox]` + `label` + `button.destroy`. | P0 | Functional §3,6 |
| TODO-4 | Toggle individual todo completed/uncompleted. | P0 | Functional §5 |
| TODO-5 | Remove a todo. | P0 | Functional §6 |
| TODO-6 | Footer (`footer.footer`) appears when ≥ 1 todo exists. | P0 | Functional §4 |
| TODO-7 | Counter (`span.todo-count`) shows items left. | P0 | Functional §11 |
| TODO-8 | Filter buttons: All / Active / Completed (`ul.filters`). | P0 | Functional §7-8 |
| TODO-9 | "Clear completed" button (`button.clear-completed`) visible when ≥ 1 completed. | P0 | Functional §9-10 |
| TODO-10 | Double-click to edit a todo (adds class `editing`, shows `input.edit`). | P0 | Functional §12 |
| TODO-11 | URL changes on filter click (`#/`, `#/active`, `#/completed`). | P0 | Functional §12 |
| TODO-12 | "Toggle all" checkbox (`input#toggle-all.toggle-all` + `label[for=toggle-all]`). | P1 | — |
| TODO-13 | Correct CSS matching official `todomvc-app-css`. | P0 | Functional §3,6 |
| TODO-14 | Info footer below app (`footer.info`): "Double-click to edit a todo" etc. | P0 | Functional §3 |

### 4.6 Documentation

| ID | Requirement | Priority | Audit Ref |
|----|-------------|----------|-----------|
| DOC-1 | Single Markdown file (`docs/FRAMEWORK.md`). | P0 | Functional §1 |
| DOC-2 | Top-level overview of all framework features. | P0 | Functional §2 |
| DOC-3 | Code examples: create element, add attributes, create event, nest elements. | P0 | Functional §3 |
| DOC-4 | Explanation of **how** the framework works (VDOM, render cycle, etc.). | P0 | Functional §4 |
| DOC-5 | Getting started / Quick start section. | P1 | — |
| DOC-6 | API reference for every public function. | P1 | — |

---

## 5  Technology Stack

| Concern | Choice | Rationale |
|---------|--------|-----------|
| Runtime | **Bun** | High-performance JS runtime; integrated test runner and package manager. |
| Language | **ES2026+ JavaScript** | `using`, `top-level await`, `structuredClone`, `Array.fromAsync`, `Object.groupBy`, `Promise.withResolvers`, arrow functions, destructuring, optional chaining, nullish coalescing. |
| Module System | **ES Modules** (native `import`/`export`) | No CommonJS. |
| Dev Server & Bundler | **Vite 6** | Fast HMR; zero-config for vanilla JS; used only for DX, not a runtime dependency. |
| Linting & Formatting | **Biome** | Fast stable tool for linting, formatting, and static analysis. |
| Testing | **Vitest** | Vite-native, fast, ESM-first. |
| CSS | **Vanilla CSS** (TodoMVC official CSS) | Audit requires matching the reference examples. |
| Runtime Dependencies | **None** | Audit gate: no React, Angular, Vue, etc. |

---

## 6  Project Directory Structure

```
mini-framework/
├── docs/
│   ├── audit.md              # Audit checklist (read-only)
│   ├── requirements.md       # Requirements spec (read-only)
│   ├── PRD.md                # This document
│   ├── SDS.md                # Software Design Specification
│   ├── BOMBERMAN-ARCHITECTURE.md
│   └── FRAMEWORK.md          # Framework user documentation
├── src/
│   ├── framework/            # The micro-framework library
│   │   ├── dom.js            # Direct DOM manipulation & reactivity creation
│   │   ├── component.js      # Component base class / helpers
│   │   ├── store.js          # Fine-grained Signals (createStore, createSignal, createEffect)
│   │   ├── router.js         # Hash router (createRouter)
│   │   ├── events.js         # EventBus (emit, on, off)
│   │   ├── ecs.js            # Game Engine ECS / loops
│   │   └── index.js          # Barrel export
│   ├── todoapp/              # TodoMVC implementation
│   │   ├── ...
│   └── bomberman/            # Bomberman implementation
│       ├── app.js
│       ├── game/
│       │   ├── systems/
│       │   └── map/
│       ├── ui/
│       └── net/
├── tests/
│   ├── dom.test.js
│   ├── store.test.js
│   ├── router.test.js
│   ├── ecs.test.js
│   └── events.test.js
├── AGENTS.md
├── README.md
├── package.json
├── vite.config.js
└── .gitignore
```

---

## 7  Non-Functional Requirements

| NFR | Target |
|-----|--------|
| **Performance** | TodoMVC renders 100 todos in < 16 ms (one frame). Bonus audit: "similar performance to examples". |
| **Bundle Size** | Framework < 5 KB minified + gzipped. |
| **Browser Support** | Latest Chrome, Firefox, Safari, Edge. |
| **Code Quality** | Biome clean; follows "good practices" per audit. |
| **No External Deps** | `dependencies` in package.json must be empty. |
| **Async-friendly** | Use async patterns where beneficial (Bonus audit §5). |

---

## 8  Acceptance Criteria ↔ Audit Gate Mapping

Each audit question is mapped to a requirement ID above. The full mapping:

| Audit Question | Passes When |
|----------------|-------------|
| No high-level library used? | `dependencies: {}` in package.json. Framework code is all in `src/framework/`. |
| Documentation in markdown? | `docs/FRAMEWORK.md` exists. |
| Doc has feature overview? | DOC-2 satisfied. |
| Doc has code examples? | DOC-3 satisfied. |
| Doc explains how framework works? | DOC-4 satisfied. |
| TodoMVC has every element? | TODO-1 through TODO-14 satisfied. Verified against reference. |
| Correct classes/IDs? | `section.todoapp`, `header.header`, `input.new-todo`, `section.main`, `input#toggle-all`, `ul.todo-list`, `li > div.view > input.toggle + label + button.destroy`, `footer.footer`, `span.todo-count`, `ul.filters`, `button.clear-completed`, `footer.info`. |
| Add a todo? | TODO-1. |
| Footer appears on add? | TODO-6. |
| Check/uncheck a todo? | TODO-4. |
| Remove a todo? | TODO-5. |
| Active filter works? | TODO-8. |
| Completed filter works? | TODO-8. |
| Clear completed visible? | TODO-9. |
| Clear completed works? | TODO-9. |
| URL changes on filter? | TODO-11, RTR-1. |
| Counter updates? | TODO-7. |
| Double-click to edit? | TODO-10. |
| Good practices? | Biome check, clean code, no globals, proper naming. |
| Performance similar? | NFR Performance. |
| Easier DOM handling? | Declarative `createElement` API with reactive Signals. |
| Easier routing? | `createRouter` one-liner setup. |
| Runs quickly? | Fine-grained DOM updates (no VDOM diffing). 60 FPS ECS game loop. |
| Uses async? | Async store updates / lazy rendering where appropriate. |

### 8.1 Requirements.md Traceability

The project adheres to four core structural requirements defined in `requirements.md`.

| ID | Requirement | Ticket(s) | Detail |
|----|-------------|-----------|--------|
| **REQ-DOM** | Abstracting the DOM | A-01, A-02 | Implement VNode schema and render/mount logic. |
| **REQ-RTR** | Routing System | B-03, C-03 | URL hash synchronization with application state. |
| **REQ-STA** | State Management | B-02, D-09 | Centralized reachable state with immutable updates. |
| **REQ-EVT** | Event Handling | B-01, D-09 | Custom EventBus and declarative VNode event binding. |

**Inversion of Control**: As a framework, the code maintains IoC where the library calls the client components via `render()` and lifecycle hooks (Ticket D-09).

---

## 9  Risks & Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| Signals / reactivity memory leaks | High | Ensure `createEffect` ties to component lifecycles for auto-cleanup. |
| TodoMVC CSS mismatch | Medium | Use the official `todomvc-app-css` stylesheet verbatim. |
| ECS render thrashing | High | Always strictly separate fixed-update simulation from the batched DOM commit phase. |

---

## 10  Success Metrics

1. **100 % audit pass** — every Functional gate question answered "yes".
2. **All Bonus questions affirmative** — performance, ergonomics, async.
3. **Auditor can use framework from docs alone** — no external guidance needed.
