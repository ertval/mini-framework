# mini-framework ✨

[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](https://www.gnu.org/licenses/gpl-3.0)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-zero-success)](package.json)
[![ES2026+](https://img.shields.io/badge/JS-ES2026%2B-yellow)](https://tc39.es/)
[![TodoMVC First](https://img.shields.io/badge/focus-TodoMVC%20Audit-brightgreen)](docs/audit.md)
[![Bun Runtime](https://img.shields.io/badge/runtime-Bun-black)](https://bun.sh/)

A zero-dependency JavaScript micro-framework project focused on building core framework primitives and proving them through a strict TodoMVC reference implementation.

## Why this exists 🧭

This repository is built to satisfy the required school audit scope:

- `docs/requirements.md`
- `docs/audit.md`

Primary success criteria:

1. Implement framework features (DOM abstraction, routing, state, event handling).
2. Ship a TodoMVC that matches structure and behavior expectations.
3. Provide docs clear enough for an auditor to use the framework without guessing.

High-frequency application support (for example games and simulations) is an optimization goal, not the primary acceptance gate of this repository.

## Scope Policy ✅

### In Scope (must pass)

- Framework primitives:
  - DOM abstraction (`createElement`, mount helpers)
  - Fine-grained reactivity (`createSignal`, `createEffect`)
  - Hash router (`createRouter`)
  - Event system (`EventBus`, declarative DOM events)
- Fully compliant TodoMVC app behavior and DOM structure
- Auditor-friendly markdown documentation

### Out of Primary Scope (non-blocking)

- Implementing any specific downstream game/application in this repository
- SSR and TypeScript migration
- External runtime dependencies

## Architecture at a glance 🏗️

```text
Application (TodoMVC)
        |
        v
mini-framework API
  - dom.js
  - store.js
  - router.js
  - events.js
  - (optional) ecs.js
        |
        v
Real DOM (no Virtual DOM required)
```

Design principle:

- Keep updates localized and explicit.
- Use reactive signals for low/medium frequency UI updates.
- For downstream high-frequency workloads (for example games), keep simulation and DOM commit separated.

See:

- `docs/FRAMEWORK.md`
- `docs/PRD.md`
- `docs/SDS.md`
- `docs/HIGH-FREQUENCY-ARCHITECTURE.md`

## Current Repository Status 📌

At the time of this update, the repo is documentation-rich and planning-first.

- Architecture/docs: present
- Requirements/audit references: present
- Implementation and test scaffold: tracked in `docs/ticket-tracker.md`

Use the tracker as the execution source for build-out order.

## Project Layout (target) 📂

```text
mini-framework/
├── src/
│   ├── framework/
│   │   ├── dom.js
│   │   ├── component.js
│   │   ├── store.js
│   │   ├── router.js
│   │   ├── events.js
│   │   ├── ecs.js
│   │   └── index.js
│   └── todoapp/
├── tests/
├── docs/
│   ├── requirements.md
│   ├── audit.md
│   ├── FRAMEWORK.md
│   ├── PRD.md
│   ├── SDS.md
│   ├── HIGH-FREQUENCY-ARCHITECTURE.md
│   └── ticket-tracker.md
└── README.md
```

## Quick Start 🚀

### 1) Prerequisites

- Bun installed (`bun --version`)
- A modern browser

### 2) Install dependencies

```bash
bun install
```

### 3) Run dev server

```bash
bun run dev
```

### 4) Run tests

```bash
bun test
```

### 5) Lint and format checks

```bash
bun run lint      # Check for errors and formatting issues with biome
bun run fix       # Automatically fix safe errors (formatting, import sorting)
```

### 6) Build for production

```bash
bun run build
```

## Developer Runbook 🛠️

Use this sequence for every feature ticket:

1. Read requirement mapping in `docs/ticket-tracker.md`.
2. Implement only the minimum code to satisfy mapped requirements.
3. Run `bun test`.
4. Run `bun run lint`. Use `bun run fix` to resolve auto-correctable issues.
5. Re-check against `docs/audit.md` behavior checklist.
6. Update docs when public API behavior changes.

## TodoMVC Compliance Checklist (summary) 🧪

The app must support all of the following:

- Add todo on Enter in `.new-todo`
- Toggle completion with `.toggle`
- Delete via `.destroy`
- Edit on double-click, commit on Enter/blur, cancel on Escape
- Remove todo when edit commit is empty after trim
- Footer visibility rules and active counter correctness
- Filters: all / active / completed + selected state
- URL hash sync for filters
- Clear completed behavior
- Toggle-all behavior

Canonical acceptance list:

- `docs/audit.md`

## Framework API Intent (high-level) 🔧

- `createElement(tag, attrs, ...children)`
- `createSignal(initialValue)`
- `createEffect(fn)`
- `createStore(initialState)` (optional helper)
- `createRouter(routes)`
- `EventBus` / `eventBus`
- `createLoop` / ECS helpers (optional extension)

Detailed examples live in:

- `docs/FRAMEWORK.md`

## High-Frequency Readiness Note 🎮

This framework is intentionally designed so downstream high-frequency applications (for example games) can use:

- fixed-step simulation (`fixedUpdate`) for deterministic rules
- render-intent batching for efficient DOM writes
- event bus + signals for HUD/menu state

That guidance exists to keep the architecture extensible without shifting this repo away from requirements-first, TodoMVC-first delivery.

## Documentation Index 📚

- Requirements: `docs/requirements.md`
- Audit gate: `docs/audit.md`
- Product requirements: `docs/PRD.md`
- Technical design: `docs/SDS.md`
- Framework guide: `docs/FRAMEWORK.md`
- Ticket plan: `docs/ticket-tracker.md`
- High-frequency architecture notes: `docs/HIGH-FREQUENCY-ARCHITECTURE.md`

## License ⚖️

Distributed under GPL v3. See LICENSE for details.
