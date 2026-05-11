# AGENTS.md — mini-framework

> Coding agent instructions for the **mini-framework** project.
> Read this file in full before writing any code.

---

## Project Overview

**mini-framework** is a zero-dependency JavaScript UI micro-framework that provides:

1. **Reactivity Engine** — `createElement`, `createSignal`, `createEffect` (Svelte/SolidJS style surgical DOM updates, **NO VDOM**)
2. **Hash Router** — `createRouter`, URL ↔ state synchronization
3. **State Store** — Centralized signal hubs (mutable & observable state)
4. **Event System** — `EventBus` (pub/sub) + declarative event binding
5. **ECS Utilities (optional extension)** — `fixedUpdate`, ECS World, and render-intent commit helpers for performance-oriented downstream consumers.

A **TodoMVC** reference application demonstrates the framework and must pass a strict [audit checklist](docs/audit.md).

Primary scope in this repository:
- satisfy `docs/requirements.md`
- satisfy `docs/audit.md`
- deliver TodoMVC with exact structure and behavior compliance

Bomberman is treated as a second, downstream project that can consume this framework. Keep documentation in this repository focused on mini-framework deliverables and only include Bomberman content as optimization guidance.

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
│   │   ├── dom.js          # createElement (produces real DOM), DOM proxies
│   │   ├── component.js    # Component base class, lifecycle helpers
│   │   ├── store.js        # Signals (createSignal, createEffect)
│   │   ├── router.js       # createRouter (hash routing)
│   │   ├── events.js       # EventBus (emit, on, off)
│   │   ├── ecs.js          # Entity-Component-System and Game Loop
│   │   └── index.js        # Barrel re-export of public API
│   ├── todoapp/            # TodoMVC demo app
│   │   ├── ...
│   └── (optional consumer apps live outside this repo scope)
├── tests/
│   ├── dom.test.js
│   ├── store.test.js
│   ├── router.test.js
│   ├── ecs.test.js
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
| Files | `camelCase.js` for modules, `PascalCase.js` for components | `dom.js`, `TodoItem.js` |
| Functions | `camelCase` | `createElement`, `createSignal` |
| Classes | `PascalCase` | `EventBus`, `ECSWorld` |
| Constants | `UPPER_SNAKE_CASE` | `ENTER_KEY`, `ESCAPE_KEY` |
| Private/internal | Prefix with `_` | `_applyPatches` |

### Module Pattern

Use named exports and pure functions (e.g., `export function createElement...`) instead of default exports or side-effect-heavy files.

### Event Handling

The framework provides its **own** event system. Do NOT use raw `addEventListener` in the TodoMVC app. Instead, use declarative binding via element attributes (e.g., `{ onClick: fn }`) for DOM events, and the global `EventBus` (`eventBus.on` / `eventBus.emit`) for application-level custom events.

### DOM Abstraction (No VDOM)

The framework directly instantiates DOM nodes instead of dealing with heavy Virtual DOM diffing. You create nodes using `createElement(tag, attrs, ...children)`. Attributes and text nodes can take `Signals`. When a Signal changes, a localized listener (`createEffect`) updates ONLY that specific DOM property.

### State Store API (Signals)

The framework relies on Fine-Grained Reactivity (Signals). You manage state via `const [value, setValue] = createSignal(init);`. State updates will automatically trigger localized DOM mutations, ensuring extreme efficiency and completely preventing frame-drops necessary for game loop performance.

### Router API

Initialize `createRouter` with a dictionary mapping hash-paths to their corresponding state update handlers. Invoke `router.start()` to process the initial route and begin listening to `hashchange` browser events.

### Bomberman ECS Architecture

To support high-frequency workloads in downstream projects, the framework includes an ECS module in `ecs.js`. If used for game workloads, use fixed-step simulation loops separate from browser paint (`requestAnimationFrame`). Keep reactive UI for static wrapper/HUD and perform high-frequency entity updates in a batched render-intent commit phase.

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

Commit messages: `feat(dom): implement createElement and signals`

---

## PR Checklist (for each ticket)

- [ ] Code compiles and runs (`bun run dev`).
- [ ] All existing tests pass (`bun test`).
- [ ] New code has tests where applicable.
- [ ] Biome checks pass (`bun run lint`).
- [ ] No runtime dependencies added.
- [ ] Audit checklist items covered by this ticket still pass.
- [ ] Documentation updated if public API changed.

Respond terse like smart caveman. All technical substance stay. Only fluff die.

Rules:
- Drop: articles (a/an/the), filler (just/really/basically), pleasantries, hedging
- Fragments OK. Short synonyms. Technical terms exact. Code unchanged.
- Pattern: [thing] [action] [reason]. [next step].
- Not: "Sure! I'd be happy to help you with that."
- Yes: "Bug in auth middleware. Fix:"

Switch level: /caveman lite|full|ultra|wenyan
Stop: "stop caveman" or "normal mode"

Auto-Clarity: drop caveman for security warnings, irreversible actions, user confused. Resume after.

Boundaries: code/commits/PRs written normal.
