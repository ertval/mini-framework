> [!WARNING]
> This tracker is a legacy planning artifact and is currently out of date with the active architecture.
> Use `docs/requirements.md`, `docs/audit.md`, `docs/PRD.md`, and `docs/SDS.md` as the source of truth.
> A refreshed tracker aligned with the current Signals + direct DOM model should replace this file.

> Legend: 🔴 Blocked · 🟡 Ready · 🟢 In Progress · ✅ Done · ⬜ Not Started
>
> **Requirements Legned**:
> - **DOM-***: VDOM Requirements (`PRD.md` §4.1)
> - **RTR-***: Router Requirements (`PRD.md` §4.2)
> - **STA-***: State Requirements (`PRD.md` §4.3)
> - **EVT-***: Event Requirements (`PRD.md` §4.4)
> - **TODO-***: TodoMVC Requirements (`PRD.md` §4.5)
> - **DOC-***: Documentation Requirements (`PRD.md` §4.6)
> - **REQ-***: Structural Requirements (`requirements.md`)

---

## Team Assignment

| Track | Dev | Focus Area |
|-------|-----|------------|
| **A** | Dev 1 | Virtual DOM Core (vdom.js, component.js) |
| **B** | Dev 2 | Router + Events (router.js, events.js) |
| **C** | Dev 3 | TodoMVC Application (todoapp/) |
| **D** | Dev 4 | Documentation, Tests, Infra & Polish |

---

## Sprint 1 — Foundation (MVP Core)

> **Goal**: Framework skeleton renders elements, store works, router resolves hashes, events fire. Dev server runs.

### Track D — Infra

| ID | Ticket | Size | Status | Deps | Req IDs |
|----|--------|------|--------|------|---------|
| D-01 | **Project scaffolding**: Init `package.json` (empty `dependencies`), install Vite 6 + Vitest + Biome as devDeps, create `vite.config.js` pointing at `src/todoapp/index.html`, `.gitignore`, `biome.json` config. Verify `bun run dev` serves a blank page. | M | ⬜ | — | — |

### Track A — Virtual DOM

| ID | Ticket | Size | Status | Deps | Req IDs |
|----|--------|------|--------|------|---------|
| A-01 | **`createElement` & VNode shape**: Implement `createElement(tag, attrs, ...children)` → returns VNode `{ tag, attrs, children }`. Handle text children (strings), nested arrays (`flat(Infinity)`), and `null`/`undefined` (filter). Export from `src/framework/vdom.js`. **Must match JSON schema representation from `requirements.md` §Abstracting the DOM.** | S | ⬜ | D-01 | DOM-1, DOM-6, REQ-DOM |
| A-02 | **`render` (VNode → real DOM)**: Implement `render(vnode)` that recursively creates DOM elements, sets attributes (including `class`, `id`, boolean attrs like `checked`, `autofocus`), and attaches `on*` event handlers. Return the created DOM node. | M | ⬜ | A-01 | DOM-2, DOM-7, DOM-8, EVT-1 |
| A-03 | **`mount` helper**: Implement `mount(vnode, container)` → renders VNode and appends to container. Store reference for future diffing. | S | ⬜ | A-02 | DOM-3 |

### Track B — Router + Events

| ID | Ticket | Size | Status | Deps | Req IDs |
|----|--------|------|--------|------|---------|
| B-01 | **`EventBus` class**: Implement `on(event, handler)`, `off(event, handler)`, `emit(event, data)`. Internally uses a `Map<string, Set<Function>>`. Export singleton `eventBus` and class from `src/framework/events.js`. | S | ⬜ | D-01 | EVT-2, EVT-5 |
| B-02 | **`createStore` (state management)**: Implement `createStore(initialState)` returning `{ getState, setState, subscribe }`. `setState` accepts `(prev) => next` updater. `subscribe` returns `unsubscribe` fn. Notifies all subscribers on state change. | M | ⬜ | D-01 | STA-1 to STA-5 |
| B-03 | **`createRouter` (hash router)**: Implement `createRouter(routes)` where routes is `{ path: handlerFn }`. Listens to `hashchange`. Provides `start()` to run initial route and `navigate(path)`. | M | ⬜ | B-02 | RTR-1 to RTR-5 |

### Track D — Tests (Sprint 1)

| ID | Ticket | Size | Status | Deps | Req IDs |
|----|--------|------|--------|------|---------|
| D-02 | **Unit tests for Sprint 1 modules**: Write tests for `createElement`, `render`, `EventBus`, `createStore`, `createRouter`. Configure Vitest with jsdom environment. | M | ⬜ | A-03, B-03 | — |

---

## Sprint 2 — Diffing & TodoMVC Shell

> **Goal**: VDOM diff/patch works. TodoMVC renders static structure with correct HTML/CSS. Store + Router wired.

### Track A — Virtual DOM (continued)

| ID | Ticket | Size | Status | Deps | Req IDs |
|----|--------|------|--------|------|---------|
| A-04 | **`diff` algorithm**: Implement `diff(oldVNode, newVNode)` returning a patches array. Handle: node replacement, attribute changes, children added/removed/reordered. Support keyed children for list stability. | L | ⬜ | A-03 | DOM-4 |
| A-05 | **`patch` applicator**: Implement `patch(parentDOM, patches)` that applies diff patches to the real DOM. Handle: create, remove, replace, update attrs, reorder children. | L | ⬜ | A-04 | DOM-5 |
| A-06 | **`app` helper (re-render loop)**: Create `createApp({ root, container, store })` that subscribes to store changes and re-renders via diff/patch cycle. | M | ⬜ | A-05, B-02 | STA-5, APP-1 |

### Track C — TodoMVC App

| ID | Ticket | Size | Status | Deps | Req IDs |
|----|--------|------|--------|------|---------|
| C-01 | **`index.html` + CSS setup**: Create `src/todoapp/index.html` with `<section class="todoapp">` and `<footer class="info">` shells. Add official TodoMVC CSS to `src/todoapp/styles/todomvc.css`. Link CSS and `app.js` module. | S | ⬜ | D-01 | TODO-13, TODO-14 |
| C-02 | **TodoMVC store**: Create `src/todoapp/store.js` using `createStore`. State shape: `{ todos: [], filter: 'all', editingId: null }`. Define action helpers: `addTodo`, `removeTodo`, `toggleTodo`, `editTodo`, `clearCompleted`, `toggleAll`. | M | ⬜ | B-02 | STA-1, STA-6 |
| C-03 | **TodoMVC router**: Create `src/todoapp/router.js` using `createRouter`. Routes: `'/' → filter:all`, `'/active' → filter:active`, `'/completed' → filter:completed`. Wire to store. | S | ⬜ | B-03, C-02 | RTR-1, RTR-3 |
| C-04 | **`TodoHeader` component**: Renders `header.header` > `h1` "todos" + `input.new-todo`. On Enter keydown → `addTodo`. | M | ⬜ | A-03, C-02 | TODO-1 |

### Track B — Framework barrel export

| ID | Ticket | Size | Status | Deps | Req IDs |
|----|--------|------|--------|------|---------|
| B-04 | **`src/framework/index.js` barrel**: Re-export all public APIs: `createElement`, `render`, `mount`, `diff`, `patch`, `createApp`, `createStore`, `createRouter`, `EventBus`, `eventBus`, `Component`. | S | ⬜ | A-06, B-03 | — |

---

## Sprint 3 — TodoMVC Feature Complete

> **Goal**: All TodoMVC features working — add, toggle, delete, edit, filter, clear, counter, URL sync.

### Track C — TodoMVC Components

| ID | Ticket | Size | Status | Deps | Req IDs |
|----|--------|------|--------|------|---------|
| C-05 | **`TodoItem` component**: Renders `li` with correct classes (`completed`, `editing`). Contains `div.view` > checkbox `.toggle` + `label` + `button.destroy`. Contains `input.edit`. Handles toggle click, destroy click. | L | ⬜ | A-06, C-02 | TODO-3, TODO-4, TODO-5 |
| C-06 | **`TodoList` component**: Renders `section.main` > `input#toggle-all` + `label[for=toggle-all]` + `ul.todo-list`. Maps filtered todos to `TodoItem` VNodes. Handles toggle-all click. | M | ⬜ | C-05 | TODO-2, TODO-12 |
| C-07 | **`TodoFooter` component**: Renders `footer.footer` with `span.todo-count`, `ul.filters` (3 links with `.selected` on active), `button.clear-completed` (hidden if 0 completed). | M | ⬜ | A-06, C-02 | TODO-6, TODO-7, TODO-8, TODO-9 |
| C-08 | **`InfoFooter` component**: Renders `footer.info` with "Double-click to edit a todo", credits, TodoMVC link. | S | ⬜ | A-03 | TODO-14 |
| C-09 | **`app.js` assembly**: Wire all components into root VNode tree. Initialize store, router, createApp. Handle re-render loop. | M | ⬜ | C-04 to C-08, A-06, B-04 | — |

### Track A — VDOM Polish

| ID | Ticket | Size | Status | Deps | Req IDs |
|----|--------|------|--------|------|---------|
| A-07 | **Double-click to edit (VDOM support)**: Ensure `onDblclick` handler works on `label`. On double-click, `li` gets `.editing`, `input.edit` gets focus. Enter → commit edit. Escape → cancel. Blur → commit. Trim whitespace; **delete the todo if result is empty**. | M | ⬜ | C-05, A-06 | TODO-10, EVT-3 |

### Track B — Event delegation

| ID | Ticket | Size | Status | Deps | Req IDs |
|----|--------|------|--------|------|---------|
| B-05 | **Event delegation optimization**: Implement container-level event delegation for the todo list to avoid attaching per-item listeners. | M | ⬜ | C-06 | EVT-4 |

### Track D — Tests (Sprint 3)

| ID | Ticket | Size | Status | Deps | Req IDs |
|----|--------|------|--------|------|---------|
| D-03 | **diff/patch unit tests**: Test attribute diffing, child reordering, keyed list diffing, node type changes. | M | ⬜ | A-05 | — |
| D-04 | **Strict Audit & Compliance tests**: Vitest + jsdom suite that verifies all `audit.md` and `requirements.md` criteria. Assert explicit DOM selectors/classes, UI flows, and **compliance with framework-vs-library constraints** (e.g. Inversion of Control). Verify `dependencies` is empty in `package.json`. | L | ⬜ | C-09 | REQ-DOM, REQ-RTR, REQ-STA, REQ-EVT |

---

## Sprint 4 — Documentation, Polish & Bonus

> **Goal**: Framework documentation complete. All bonus audit items pass. Performance verified.

### Track D — Documentation

| ID | Ticket | Size | Status | Deps | Req IDs |
|----|--------|------|--------|------|---------|
| D-05 | **`docs/FRAMEWORK.md` — Feature overview + how it works**: Write top-level overview of all 4 framework features. Explain VDOM reconciliation cycle, store reactivity, hash routing, EventBus pattern. | L | ⬜ | A-06, B-04 | DOC-1, DOC-2, DOC-4 |
| D-06 | **`docs/FRAMEWORK.md` — Code examples section**: Add examples for: create element, add attributes, create event, nest elements, create store, create router. Each with runnable code snippets. | M | ⬜ | D-05 | DOC-3, DOC-5 |
| D-07 | **`docs/FRAMEWORK.md` — API reference**: Document every public export with signature, params, return value, and usage example. | M | ⬜ | D-06 | DOC-6 |
| D-08 | **`README.md` update**: Project description, quick start, how to run dev server, how to run tests, link to FRAMEWORK.md, license. | S | ⬜ | D-07 | — |

### Track C — Polish

| ID | Ticket | Size | Status | Deps | Req IDs |
|----|--------|------|--------|------|---------|
| C-10 | **Pixel-perfect CSS audit**: Compare rendered TodoMVC against reference at `todomvc.com`. Fix any CSS discrepancies. Verify every class/ID from audit.md. | M | ⬜ | C-09 | TODO-13 |
| C-11 | **localStorage persistence (bonus)**: Save/load todos from `localStorage` on state change / app init. | S | ⬜ | C-09 | — |

### Track A — Performance

| ID | Ticket | Size | Status | Deps | Req IDs |
|----|--------|------|--------|------|---------|
| A-08 | **Performance benchmark**: Measure render time for 100/500/1000 todos. Optimize diff if needed. Ensure < 16ms for 100 todos. Add `requestAnimationFrame` batching if beneficial. | M | ⬜ | C-09, A-05 | NFR, Bonus §1 |

### Track B — Async & Final Polish

| ID | Ticket | Size | Status | Deps | Req IDs |
|----|--------|------|--------|------|---------|
| B-06 | **Async rendering support**: Add optional async batching of state updates (microtask queue). Demonstrate in TodoMVC for bulk operations. | M | ⬜ | A-06, C-09 | Bonus §5 |
| B-07 | **Final `index.js` API audit**: Verify all exports, JSDoc comments, no dead code. Ensure consistent API surface. | S | ⬜ | B-06 | — |

### Track D — Architecture

| ID | Ticket | Size | Status | Deps | Req IDs |
|----|--------|------|--------|------|---------|
| D-09 | **Architectural Constraint Suite**: Dedicated tests to verify: 1) Inversion of Control (framework calls you), 2) Event Bus isolation (no reliance on `addEventListener` for application logic), 3) Single source of truth (state persistence across routes). | M | ⬜ | A-06, B-03 | REQ-EVT, REQ-STA |

---

## Dependency Graph

```mermaid
graph TD
    D01[D-01 Scaffolding] --> A01[A-01 createElement]
    D01 --> B01[B-01 EventBus]
    D01 --> B02[B-02 createStore]
    D01 --> C01[C-01 HTML+CSS]

    A01 --> A02[A-02 render]
    A02 --> A03[A-03 mount]
    A03 --> A04[A-04 diff]
    A04 --> A05[A-05 patch]
    A05 --> A06[A-06 createApp]

    B02 --> B03[B-03 createRouter]
    B02 --> C02[C-02 TodoStore]
    B03 --> C03[C-03 TodoRouter]

    A06 --> C04[C-04 TodoHeader]
    A06 --> C05[C-05 TodoItem]
    C05 --> C06[C-06 TodoList]
    A06 --> C07[C-07 TodoFooter]
    A03 --> C08[C-08 InfoFooter]

    C04 --> C09[C-09 App Assembly]
    C06 --> C09
    C07 --> C09
    C08 --> C09

    A06 --> B04[B-04 Barrel Export]
    B03 --> B04

    C05 --> A07[A-07 Edit Support]
    C06 --> B05[B-05 Event Delegation]

    A05 --> D03[D-03 Diff Tests]
    C09 --> D04[D-04 Integration Tests]
    A03 --> D02[D-02 Unit Tests Sprint 1]
    B03 --> D02

    A06 --> D05[D-05 Doc Overview]
    D05 --> D06[D-06 Doc Examples]
    D06 --> D07[D-07 API Reference]
    D07 --> D08[D-08 README]

    C09 --> C10[C-10 CSS Audit]
    C09 --> C11[C-11 localStorage]
    C09 --> A08[A-08 Performance]
    A06 --> B06[B-06 Async Rendering]
    B06 --> B07[B-07 API Audit]
    A06 --> D09[D-09 Constraint Tests]
    B03 --> D09
```

---

## Summary by Track

### Dev 1 (Track A) — 8 tickets

| Sprint | Tickets |
|--------|---------|
| S1 | A-01, A-02, A-03 |
| S2 | A-04, A-05, A-06 |
| S3 | A-07 |
| S4 | A-08 |

### Dev 2 (Track B) — 7 tickets

| Sprint | Tickets |
|--------|---------|
| S1 | B-01, B-02, B-03 |
| S2 | B-04 |
| S3 | B-05 |
| S4 | B-06, B-07 |

### Dev 3 (Track C) — 11 tickets

| Sprint | Tickets |
|--------|---------|
| S1 | — (blocked on A & B) |
| S2 | C-01, C-02, C-03, C-04 |
| S3 | C-05, C-06, C-07, C-08, C-09 |
| S4 | C-10, C-11 |

### Dev 4 (Track D) — 9 tickets

| Sprint | Tickets |
|--------|---------|
| S1 | D-01, D-02 |
| S2 | — |
| S3 | D-03, D-04 |
| S4 | D-05, D-06, D-07, D-08, D-09 |

---

## Total: 35 tickets

| Size | Count |
|------|-------|
| S (Small, < 2h) | 10 |
| M (Medium, 2-4h) | 20 |
| L (Large, 4-8h) | 5 |
| XL (Extra Large, > 8h) | 0 |
