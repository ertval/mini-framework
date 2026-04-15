# AGENTS.md — mini-framework

> Coding agent instructions for the **mini-framework** project.
> Read this file in full before writing any code.

---

## Project Overview

**mini-framework** is a zero-dependency JavaScript UI micro-framework that provides:

1. **Virtual DOM** — `createElement`, `render`, `diff`, `patch`, `createApp`
2. **Hash Router** — `createRouter`, URL ↔ state synchronization
3. **State Store** — `createStore`, centralized observable state
4. **Event System** — `EventBus` (pub/sub) + declarative event binding

A **TodoMVC** reference application demonstrates the framework and must pass a strict [audit checklist](docs/audit.md).

---

## Source of Truth

| Document | Path | Purpose |
|----------|------|---------|
| Requirements | `docs/requirements.md` | What must be built |
| Audit Gate | `docs/audit.md` | Pass/fail acceptance criteria |
| PRD | `docs/PRD.md` | Detailed requirements & architecture |
| SDS | `docs/SDS.md` | Technical spec and API examples |
| This file | `AGENTS.md` | Agent coding guidelines |

**Always verify your work against `docs/audit.md` before marking a ticket done.**

---

## Technology Constraints

| Rule | Detail |
|------|--------|
| **Language** | ES2026+ JavaScript only. Use modern features: `using`, `top-level await`, `structuredClone`, `Array.fromAsync`, `Object.groupBy`, `Promise.withResolvers`, arrow functions, destructuring, optional chaining, nullish coalescing. |
| **Modules** | ES Modules (`import`/`export`). No CommonJS (`require`). |
| **Runtime deps** | **ZERO**. `dependencies` in `package.json` must be empty. |
| **Runtime** | Bun (all dev tokens, tooling, and test runner). |
| **Dev deps** | Vite 6 (bundler/dev server), Vitest (testing), Biome (linting & formatting). |
| **CSS** | Vanilla CSS. TodoMVC uses the official `todomvc-app-css` stylesheet. |
| **No frameworks** | Do NOT import React, Angular, Vue, Svelte, Lit, or any UI library. |

---

## Directory Structure

```
mini-framework/
├── src/
│   ├── framework/          # The library — ALL framework code goes here
│   │   ├── vdom.js         # VNode, createElement, render, diff, patch
│   │   ├── component.js    # Component base class, lifecycle helpers
│   │   ├── store.js        # createStore (state management)
│   │   ├── router.js       # createRouter (hash routing)
│   │   ├── events.js       # EventBus (emit, on, off)
│   │   └── index.js        # Barrel re-export of public API
│   └── todoapp/            # TodoMVC demo app
│       ├── app.js
│       ├── components/
│       │   ├── TodoApp.js          # Root application component
│       │   ├── TodoHeader.js
│       │   ├── TodoItem.js
│       │   ├── TodoList.js
│       │   ├── TodoFooter.js
│       │   └── InfoFooter.js
│       ├── store.js
│       ├── router.js
│       └── styles/
│           └── todomvc.css
├── tests/
│   ├── vdom.test.js
│   ├── store.test.js
│   ├── router.test.js
│   └── events.test.js
├── docs/
│   ├── FRAMEWORK.md        # User-facing framework documentation
│   ├── PRD.md
│   ├── audit.md            # READ-ONLY
│   └── requirements.md     # READ-ONLY
├── AGENTS.md               # THIS FILE — READ-ONLY
├── README.md
├── package.json
├── vite.config.js
└── .gitignore
```

---

## Coding Standards

### General

- Use `const` by default; `let` when reassignment is needed. Never use `var`.
- Prefer arrow functions for callbacks; use named `function` declarations for top-level exports.
- Use template literals over string concatenation.
- Destructure function parameters and imports.
- Keep functions small (< 40 lines). Extract helpers.
- No `console.log` in production code (use only in dev/debug, guard with `if (import.meta.env.DEV)`).

### Naming Conventions

| Entity | Convention | Example |
|--------|-----------|---------|
| Files | `camelCase.js` for modules, `PascalCase.js` for components | `vdom.js`, `TodoItem.js` |
| Functions | `camelCase` | `createElement`, `createStore` |
| Classes | `PascalCase` | `EventBus`, `Component` |
| Constants | `UPPER_SNAKE_CASE` | `ENTER_KEY`, `ESCAPE_KEY` |
| Private/internal | Prefix with `_` | `_applyPatches` |

### Module Pattern

Use named exports and pure functions (e.g., `export function createElement...`) instead of default exports or side-effect-heavy files.

### Event Handling

The framework provides its **own** event system. Do NOT use raw `addEventListener` in the TodoMVC app. Instead, use declarative binding via VNode attributes (e.g., `{ onClick: fn }`) for DOM events, and the global `EventBus` (`eventBus.on` / `eventBus.emit`) for application-level custom events.

### Virtual DOM

VNodes are plain objects with `tag`, `attrs`, and `children` properties. Text nodes are internally handled strings, and children can be natively nested arrays or VNodes. Map interactions using camelCase `on*` attributes (like `onClick`); all other attributes map directly to standard DOM properties (use `class`, not `className`). Use `createApp` to wire the store and VDOM into a reactive loop.

### State Store API

`createStore` acts as a single centralized state hub triggering reactivity. Always update state immutably by returning a new object from `setState()`; never mutate state directly.

### Router API

Initialize `createRouter` with a dictionary mapping hash-paths to their corresponding state update handlers. Invoke `router.start()` to process the initial route and begin listening to `hashchange` browser events.

---

## TodoMVC — Critical DOM Structure

> [!CAUTION]
> The HTML structure of the TodoMVC app is strictly audited. You must use the exact parent and child tag hierarchy (`.todoapp`, `.header`, `.main`, `.footer`, `.info`) and all necessary ids/classes (`.new-todo`, `.toggle-all`, `.todo-list`, `.completed`, `.editing`) exactly as dictated by the official TodoMVC specification.
> 
> **See `docs/SDS.md` for the full required DOM skeleton and behavior list.**

---

## TodoMVC Behaviors Checklist

Before completing any TodoMVC ticket, verify:

- [ ] **Add**: Press Enter in `.new-todo` → new todo appears; input clears.
- [ ] **Toggle**: Click `.toggle` checkbox → todo gets/loses `.completed` class.
- [ ] **Delete**: Click `.destroy` button → todo removed.
- [ ] **Edit**: Double-click `label` → `li` gets `.editing` class; `.edit` input focused.
- [ ] **Edit commit**: Press Enter or blur `.edit` → saves; `.editing` removed. **If the input is empty after trimming, the todo must be removed.**
- [ ] **Edit cancel**: Press Escape in `.edit` → reverts to original value; `.editing` removed.
- [ ] **Footer visibility**: Shows when ≥ 1 todo; hidden when 0.
- [ ] **Counter**: `.todo-count` shows number of active (unchecked) todos.
- [ ] **Filter — All**: Shows all todos. `a[href="#/"]` gets `.selected`.
- [ ] **Filter — Active**: Shows only unchecked. `a[href="#/active"]` gets `.selected`.
- [ ] **Filter — Completed**: Shows only checked. `a[href="#/completed"]` gets `.selected`.
- [ ] **Clear completed**: Visible when ≥ 1 completed; removes all completed on click.
- [ ] **Toggle all**: Checks/unchecks all todos.
- [ ] **URL sync**: Clicking filters changes `location.hash`.
- [ ] **Persistence**: (Optional bonus) Todos persist via `localStorage`.

---

## Testing Guidelines

- Use **Vitest** for unit tests.
- Co-locate tests in `tests/` mirroring `src/framework/` (e.g., `<module>.test.js`).
- Mock the DOM with `jsdom` (Vitest environment).
- Every public API function must have ≥ 1 test.
- Run tests: `bun test`.

*(See `docs/SDS.md` or general Vite documentation for deeper test configuration examples).*

---

## Development Workflow

```bash
bun install          # Install dev dependencies (Vite, Vitest, Biome)
bun run dev          # Start Vite dev server (serves src/todoapp/)
bun test             # Run Vitest
bun run lint         # Run Biome (check & format)
bun run build        # Production build (only when needed)
```

---

## Commit & Branch Conventions

| Branch | Purpose |
|--------|---------|
| `main` | Stable, audit-ready code |
| `feat/<ticket-id>-<short-desc>` | Feature branches per ticket |
| `fix/<ticket-id>-<short-desc>` | Bug fix branches |

Commit messages: `feat(vdom): implement createElement and render`

---

## PR Checklist (for each ticket)

- [ ] Code compiles and runs (`bun run dev`).
- [ ] All existing tests pass (`bun test`).
- [ ] New code has tests where applicable.
- [ ] Biome checks pass (`bun run lint`).
- [ ] No runtime dependencies added.
- [ ] Audit checklist items covered by this ticket still pass.
- [ ] Documentation updated if public API changed.
