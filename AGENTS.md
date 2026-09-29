# AGENTS.md — mini-framework

> Coding agent instructions for the **mini-framework** project.
> Read this file in full before writing any code.

---

## Project Overview

**mini-framework** is a zero-dependency JavaScript UI micro-framework that provides:

1. **Reactivity Engine** — `createSignal`, `createEffect`, `createStore`, `batch` (Svelte/SolidJS style surgical DOM updates, **NO VDOM**)
2. **DOM Abstraction** — `createElement`, `mount`, `dispose`, `registerEffect`, `getElementEffects` (returns real DOM nodes)
3. **Hash Router** — `createRouter`, `createRouterSignalSync`, URL ↔ state synchronization
4. **Event System** — declarative `on*` binding + an `EventBus` singleton (pub/sub)
5. **App Lifecycle** — `createApp` owns mount and teardown for a given root function
6. **ECS Utilities (optional extension)** — `ECSWorld` and `createLoop`, a fixed-timestep loop that decouples simulation from `requestAnimationFrame`, for performance-oriented downstream consumers. The framework ships no object pool and no render-intent commit helper; see `docs/HIGH-FREQUENCY-ARCHITECTURE.md` for that guidance.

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
| Audit walkthrough | `docs/AUDIT-READINESS.md` | Every audit question, with manual steps and the test that proves it |
| Framework guide | `docs/FRAMEWORK.md` | User-facing API documentation — the guide an auditor reads |
| PRD | `docs/PRD.md` | Detailed requirements & architecture |
| SDS | `docs/SDS.md` | Technical spec and API examples |
| Ticket tracker | `docs/ticket-tracker.md` | 53 tickets, their coverage, and the recorded deviations |
| Bonus evidence | `docs/evidence/README.md` | Measured numbers for the bonus audit questions |
| Retrospective | `docs/RETROSPECTIVE.md` | Reflection, for the social audit questions |
| Agent workflow | `docs/AGENT_WORKFLOW.md` | How a ticket gets implemented and signed off |
| This file | `AGENTS.md` | Agent coding guidelines |

**Always verify your work against `docs/audit.md` before marking a ticket done.**

**This file is not frozen.** It was previously marked READ-ONLY, which had a
cost: it told agents to run `bun test` (which fails — the gate is
`bun run test`) and listed a `src/framework/component.js` that has never
existed. Correct it whenever it drifts from the code.

---

## Technology Constraints

| Rule | Detail |
|------|--------|
| **Language** | ES2026+ JavaScript only. Use modern features: `using`, `top-level await`, `structuredClone`, `Array.fromAsync`, `Object.groupBy`, `Promise.withResolvers`, arrow functions, destructuring, optional chaining, nullish coalescing. |
| **Modules** | ES Modules (`import`/`export`). No CommonJS (`require`). |
| **Runtime deps** | **ZERO**. `package.json` must have no `dependencies` key at all. Enforced by `tests/compliance.test.js`. || **Package tools** | Bun — package manager, script runner and dev-server driver. |
| **Test runner** | **Vitest**, not Bun's own runner. The gate is `bun run test`. `bun test` invokes Bun's runner, ignores `vitest.config.js`, and fails. |
| **Dev deps** | Vite 6 (bundler/dev server), Vitest 4 + happy-dom (testing), Biome (linting & formatting). |
| **CSS** | Vanilla CSS. TodoMVC uses `todomvc-app-css@2.4.3`, vendored verbatim into `src/todoapp/styles/` (Biome is configured to skip that directory so the file stays byte-identical to upstream). |
| **No frameworks** | Do NOT import React, Angular, Vue, Svelte, Lit, or any UI library. Enforced by a source-level scan in `tests/compliance.test.js`. |

---

## Directory Structure

```
mini-framework/
├── src/
│   ├── framework/          # The library — ALL framework code goes here
│   │   ├── dom.js          # createElement (real DOM), mount, dispose, registerEffect
│   │   ├── store.js        # createSignal, createEffect, createStore, batch
│   │   ├── router.js       # createRouter, createRouterSignalSync (hash routing)
│   │   ├── events.js       # EventBus singleton (on, off, emit)
│   │   ├── app.js          # createApp: mount + teardown for a root function
│   │   ├── ecs.js          # ECSWorld + createLoop (optional extension)
│   │   └── index.js        # Barrel re-export of the public API
│   ├── todoapp/            # TodoMVC demo app
│   │   ├── App.js
│   │   ├── main.js         # boot: router -> hydrate -> createApp -> persist
│   │   ├── store.js        # app state + actions (add/remove/toggle/edit/clear)
│   │   ├── persist.js      # localStorage snapshot (optional bonus)
│   │   ├── index.html
│   │   ├── styles/         # vendored todomvc-app-css (excluded from Biome)
│   │   └── components/     # Header, MainSection, TodoItem, Footer, InfoFooter
│   └── (optional consumer apps live outside this repo scope)
├── tests/                  # 28 suites: framework units + TodoMVC integration
├── docs/
│   ├── FRAMEWORK.md        # User-facing framework documentation
│   ├── AUDIT-READINESS.md  # Audit walkthrough + gate sign-off
│   ├── RETROSPECTIVE.md    # Reflection (social audit questions)
│   ├── evidence/           # Measured numbers for the bonus questions
│   ├── PRD.md
│   ├── ticket-tracker.md
│   ├── audit.md            # READ-ONLY
│   └── requirements.md     # READ-ONLY
├── .github/workflows/ci.yml
├── AGENTS.md               # THIS FILE
├── README.md
├── package.json            # exports the barrel; zero runtime deps
├── vite.config.js          # Vite: dev server + build
├── vitest.config.js        # Vitest: the single test config (happy-dom)
├── biome.json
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
- No `console.log` in production code. `biome.json` sets `noConsole: error`; the only sanctioned output is a dev-only diagnostic guarded with `!import.meta.env.PROD` plus a `// biome-ignore lint/suspicious/noConsole` comment. There are two: `dom.js` and `router.js`.

### Naming Conventions

| Entity | Convention | Example |
|--------|-----------|---------|
| Files | `camelCase.js` for modules, `PascalCase.js` for components | `dom.js`, `TodoItem.js` |
| Functions | `camelCase` | `createElement`, `createSignal` |
| Classes | `PascalCase` | `ECSWorld` |
| Constants | `UPPER_SNAKE_CASE` | `ENTER_KEY`, `ESCAPE_KEY` |
| Private/internal | Prefix with `_` | `_currentEffect`, `_elementEffects` |

### Module Pattern

Use named exports and pure functions (e.g., `export function createElement...`) instead of default exports or side-effect-heavy files.

### Event Handling

The framework provides its **own** event system. Do NOT use raw `addEventListener` in the TodoMVC app — `tests/compliance.test.js` enforces this at source level. Instead, use declarative binding via element attributes (e.g., `{ onClick: fn }`) for DOM events, and the exported `EventBus` singleton (`EventBus.on` / `EventBus.emit`) for application-level custom events.

Be honest about what this is: the declarative layer compiles to `addEventListener` internally (`src/framework/dom.js`). The requirement is that *application code* never calls it directly, and that application-level pub/sub exists as a mechanism with no DOM equivalent at all. Do not claim the platform primitive has been replaced.

### DOM Abstraction (No VDOM)

The framework directly instantiates DOM nodes instead of dealing with heavy Virtual DOM diffing. You create nodes using `createElement(tag, attrs = {}, ...children)`. Pass `{}`, not `null`, for no attributes — the default only applies to `undefined`. Attributes and text nodes can take functions (signals). When a signal changes, a localized listener (`createEffect`) updates ONLY that specific DOM property.

### State Store API (Signals)

The framework relies on Fine-Grained Reactivity (Signals). You manage state via `const [value, setValue] = createSignal(init);`. State updates trigger localized DOM mutations. Wrap multi-signal writes in `batch()` to coalesce them into a single microtask commit. Measured: a constant 2.97x fewer DOM writes, and roughly 6x faster wall-clock on a 1000-item list. Treat the speedup as noisy — quote the write counts, not the ratio (`docs/evidence/AQ24-asynchronicity.md`).

### Router API

Initialize `createRouter` with a dictionary mapping hash-paths to their corresponding state update handlers. Invoke `router.start()` to process the initial route and begin listening to `hashchange` browser events. It returns `{ start, stop }`; there is no `navigate()`.

### Bomberman ECS Architecture

To support high-frequency workloads in downstream projects, the framework includes an ECS module in `ecs.js`. If used for game workloads, use fixed-step simulation loops separate from browser paint (`requestAnimationFrame`). Keep reactive UI for static wrapper/HUD and perform high-frequency entity updates in a batched commit phase.

Entities are **opaque integer ids** held in a private set. An id carries no properties of its own — components live in a separate store keyed by id. There is no public `entities` collection, so keep DOM references in a consumer-owned `Map<id, HTMLElement>`. The commit phase and any object pool are consumer-side patterns — the framework ships neither.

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

Every item above is currently implemented and covered by a test. The per-item
mapping from question to test to implementation line is in
`docs/AUDIT-READINESS.md`. Two more behaviours the canonical app has, which are
not on the original list and were added during audit prep:

- [ ] **`.main` visibility**: hidden when the list is empty.
- [ ] **Structure parity**: `footer.info` is a sibling of `.todoapp`, and the
      stylesheet is `todomvc-app-css@2.4.3` linked from `index.html`.

---

## Testing Guidelines

- Use **Vitest** for unit tests.
- Co-locate tests in `tests/` mirroring `src/framework/` (e.g., `<module>.test.js`).
- The DOM environment is **happy-dom** (set in `vitest.config.js`). `jsdom` is not a *declared* dependency; it may still appear in `node_modules/` as a hoisted optional peer of Vitest. Do not depend on it, and do not reintroduce it into the config.
- Every public API function must have ≥ 1 test.
- Run the gate: `bun run test`. **Not `bun test`** — that invokes Bun's own runner, which ignores `vitest.config.js` and fails.

*(See `docs/SDS.md` or general Vite documentation for deeper test configuration examples).*

---

## Development Workflow

```bash
bun install          # Install dev dependencies (Vite, Vitest, Biome)
bun run dev          # Start Vite dev server (serves src/todoapp/)
bun run test         # Run Vitest — this is the gate
bun run lint         # Run Biome (check & format)
bun run build        # Production build (only when needed)
bun run policy       # The full gate: lint, then test, then build
bun run bench        # Re-derive the numbers in docs/evidence/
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
- [ ] All existing tests pass (`bun run test`).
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
