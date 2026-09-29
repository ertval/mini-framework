# mini-framework ✨

[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](LICENSE)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-zero-success)](package.json)
[![ES2026+](https://img.shields.io/badge/JS-ES2026%2B-yellow)](https://tc39.es/)
[![TodoMVC First](https://img.shields.io/badge/focus-TodoMVC%20Audit-brightgreen)](docs/audit.md)
[![Bun Runtime](https://img.shields.io/badge/runtime-Bun-black)](https://bun.sh/)

A zero-dependency JavaScript micro-framework project focused on building **fine-grained reactive primitives** and proving them through a strict TodoMVC reference implementation.

---

## 🚀 Quick Start (Auditor/Dev Runbook)

This project is designed to be **runnable directly from the repository root**.

### 1) Prerequisites
- **Bun** installed ([Installation Guide](https://bun.sh/))
- A modern evergreen browser

### 2) Installation
```bash
bun install
```

### 3) Development Server
Starts the Vite dev server for the TodoMVC application.
```bash
bun run dev
```

### 4) Testing Suite
Runs the full Vitest suite (Unit + Integration) using `vitest.config.js` (environment: `happy-dom`).
```bash
bun run test
```
> **Note:** `bun test` is **not** the gate. That invokes Bun's own test runner, whose preload does not publish every Web API these suites touch (e.g. `FocusEvent`), so it fails today. The supported command is `bun run test`, which runs `vitest run`. `bunfig.toml` documents this too.

### 5) Quality Gates (Lint & Format)
We use [Biome](https://biomejs.dev/) for strict code quality and formatting.
```bash
bun run lint      # Check for errors and formatting issues
bun run fix       # Automatically fix safe errors
bun run format    # Enforce standard formatting
```

### 6) Production Build
```bash
bun run build
```

### 7) Full Gate (all three in sequence)
```bash
bun run policy
```

---

## Verification

What each gate command actually proves, and what it does not:

| Command | What it proves | What it does **not** prove |
|---|---|---|
| `bun run lint` | Biome check (lint + format) passes over the repo. | Nothing about runtime behavior. |
| `bun run test` | 367 Vitest tests across 26 files pass: framework units (DOM, signals, store, router, events, ECS, app lifecycle, dispose/leak), TodoMVC integration (add, toggle, destroy, double-click edit, edit commit/cancel, filters, hash sync, footer, toggle-all, clear-completed, persistence, structure parity) and a full end-to-end journey that boots the real app through `src/todoapp/main.js`. | Nothing about visual fidelity in a browser, and nothing about paint cost. |
| `bun run bench` | Runs the measurement scripts in `docs/evidence/bench/` and prints DOM-mutation counts, effect-run counts, boot cost and batching ratios. | Nothing about rendering — happy-dom has no rasteriser, so paint and FPS are out of reach. |
| `bun run build` | The TodoMVC app bundles for production via Vite. | Nothing about runtime behavior. |
| `bun run policy` | Runs lint, then test, then build in order — the full gate. | It does not run `bench`, so it produces no performance numbers of its own, and no visual verification. |
| `bun run dev` | Serves the app at `http://localhost:3000` for manual inspection against `docs/audit.md`. | Not an automated gate. |

**Performance is measured here, within stated limits.** `bun run bench` produces the numbers, and `docs/evidence/` publishes them with the commands that reproduce them. What is *not* measured: browser paint time, FPS, and a side-by-side against the React, Vue or Svelte TodoMVC builds — happy-dom has no rasteriser and the other implementations were not built. `docs/audit.md` asks the auditor to compare performance with other TodoMVC examples; that specific comparison is still a manual, qualitative judgment made in the browser.

---

## 🏗️ Architecture & Theory

### System Overview
The framework implements **Fine-Grained Reactivity** using Signals. Unlike Virtual DOM frameworks, it performs **surgical DOM updates** by tracking dependencies at the attribute/text-node level.

```mermaid
graph TD
    App[TodoMVC Application] -->|Uses| Core[mini-framework API]
    
    subgraph "Framework Core"
        Core --> App2[app.js: createApp/unmount]
        Core --> DOM[dom.js: createElement/mount/dispose]
        Core --> Store[store.js: createSignal/createEffect/createStore/batch]
        Core --> Router[router.js: createRouter/createRouterSignalSync]
        Core --> Events[events.js: EventBus]
        Core -.->|optional downstream| ECS[ecs.js: ECSWorld/createLoop]
    end
    
    DOM -->|Direct Manipulation| RealDOM[Browser Real DOM]
    Store -->|Triggers| DOM
    Router -->|Updates State| Store
    App2 -->|Owns Mount + Teardown| DOM
```

`src/framework/index.js` re-exports the whole public surface; that barrel is the only supported import path.

### Design Principles
- **No Virtual DOM**: Avoid overhead of reconciliation.
- **Inversion of Control**: The framework manages the lifecycle; you provide the logic.
- **Zero Runtime Dependencies**: Every primitive is built from scratch using modern web APIs.

---

## 📂 Project Organization

```text
mini-framework/
├── src/
│   ├── framework/     # 📚 Core Framework Source
│   │   ├── app.js     #    createApp + unmount
│   │   ├── dom.js     #    createElement, mount, registerEffect, dispose
│   │   ├── store.js   #    createSignal, createEffect, createStore, batch
│   │   ├── router.js  #    createRouter, createRouterSignalSync
│   │   ├── events.js  #    EventBus
│   │   ├── ecs.js     #    ECSWorld, createLoop (optional downstream extension)
│   │   └── index.js   #    Barrel re-export of the public API
│   └── todoapp/       # 🍎 TodoMVC Reference Implementation
├── tests/             # 🧪 Unit & Integration Tests (26 files, 367 tests)
├── docs/              # 📖 Requirements & Specifications
│   ├── audit.md       # Target acceptance criteria
│   ├── SDS.md         # Technical Design Specification
│   ├── FRAMEWORK.md   # API Reference & Usage Guide
│   └── bomberman/     # Downstream design notes — NOT deliverables of this repo
├── package.json       # Project configurations
└── README.md          # You are here
```

> There is no `src/framework/component.js` and no `Component` base class. Components are plain functions that return a node built with `createElement`; lifecycle is `createApp().unmount()` and `dispose(node)`.

---

## 🛠️ Developer Workflow

The implementation follows a **Ticket-Driven Development** (TDD) approach as outlined in [docs/ticket-tracker.md](docs/ticket-tracker.md).

### feature/Fix Sequence:
1.  **Analyze**: Check requirements in `docs/requirements.md` and audit gates in `docs/audit.md`.
2.  **Plan**: Identify the ticket in [ticket-tracker.md](docs/ticket-tracker.md) and check dependencies.
3.  **Implement**: Write ES2026+ code in `src/framework/` or `src/todoapp/`.
4.  **Verify**:
    -   Pass automated tests: `bun run test`
    -   Pass quality gates: `bun run lint`
    -   Pass manual audit: Verify behaviors in `docs/audit.md`.
5.  **Document**: Update `docs/FRAMEWORK.md` if any public API changes.

---

## 🧪 Compliance Status

| Gate | Status | What backs it |
|---|---|---|
| **Structure** | Pass | DOM skeleton, ids and classes match the official TodoMVC markup; the stylesheet is `todomvc-app-css@2.4.3` vendored byte-identically. Enforced by `tests/todoStructure.test.js`. |
| **Behavior** | Pass | Add, toggle, destroy, double-click edit, edit commit/cancel, filters, hash sync, footer visibility, counter, toggle-all, clear-completed. Enforced by the `tests/todo*.test.js` suites. |
| **Reactivity** | Pass | Signal-based, no VDOM, surgical updates. Enforced by `tests/dom.test.js` and `tests/store.test.js`. |
| **Dependencies** | Pass | Zero runtime dependencies — no `dependencies` key in `package.json`. Enforced by `tests/configHygiene.test.js`. |
| **Persistence** | Pass | Todos survive a reload via `localStorage`. Enforced by `tests/todoPersistence.test.js`. |
| **Performance** | **Measured (JavaScript cost only)** | `bun run bench` runs the four scripts in `docs/evidence/bench/`, and [`docs/evidence/`](docs/evidence/README.md) publishes the numbers with the commands that reproduce them: DOM-mutation counts per update, effect-run counts, boot cost, and batched-vs-unbatched ratios. **Not measured**: browser paint time and FPS (happy-dom has no rasteriser), and any side-by-side against the React, Vue or Svelte TodoMVC builds — those implementations were never built here. |

No number in this table is asserted without a test or a runnable script behind it, and no performance figure is claimed that this repository does not actually produce. The limits above are stated again, in full, in [`docs/evidence/README.md`](docs/evidence/README.md) § *What is deliberately NOT claimed*.

Detailed tracking available in [docs/ticket-tracker.md](docs/ticket-tracker.md).

---

## 📚 Documentation Index

- **Core Requirements**: [docs/requirements.md](docs/requirements.md)
- **Audit Checklist**: [docs/audit.md](docs/audit.md)
- **Framework API Guide**: [docs/FRAMEWORK.md](docs/FRAMEWORK.md) (Read this to learn how to use the framework)
- **Technical Spec**: [docs/SDS.md](docs/SDS.md)
- **Product Requirements**: [docs/PRD.md](docs/PRD.md)
- **High-Frequency Games/ECS**: [docs/HIGH-FREQUENCY-ARCHITECTURE.md](docs/HIGH-FREQUENCY-ARCHITECTURE.md)
- **Agent Workflow Template**: [docs/AGENT_WORKFLOW.md](docs/AGENT_WORKFLOW.md)
- **Downstream Bomberman Notes**: [docs/bomberman/](docs/bomberman/) — design sketches for a separate project. Not implemented here. Start with [docs/bomberman/bomberman-bonus-gate.md](docs/bomberman/bomberman-bonus-gate.md), which states claim by claim what this repository actually ships.
- **Bonus & Social Evidence**: [docs/evidence/README.md](docs/evidence/README.md) — measured performance, runtime cost and batching, with the runnable scripts behind every number.
- **Engineering Retrospective**: [docs/RETROSPECTIVE.md](docs/RETROSPECTIVE.md) — what we learned, what we got wrong, and a qualified recommendation for the rest of the school.

---

## ⚖️ License

Distributed under the **GPL-3.0 License**. See [LICENSE](LICENSE) for details.
