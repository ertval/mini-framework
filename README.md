# mini-framework ✨

[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](LICENSE)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-zero-success)](package.json)
[![ES2026+](https://img.shields.io/badge/JS-ES2026%2B-yellow)](https://tc39.es/)
[![TodoMVC First](https://img.shields.io/badge/focus-TodoMVC%20Audit-brightgreen)](docs/audit.md)
[![Bun Runtime](https://img.shields.io/badge/runtime-Bun-black)](https://bun.sh/)

A zero-dependency JavaScript micro-framework project focused on building **fine-grained reactive primitives** and proving them through a strict TodoMVC reference implementation.

---

## 🚀 Quick Start (Auditor/Dev Runbook)

This project runs **directly from the repository root** (clone, `bun install`, `bun run dev`) **and** is packaged so an external consumer can import it by name — see [Using the Framework](#-using-the-framework).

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
| `bun run test` | 379 Vitest tests across 27 files pass: framework units (DOM, signals, store, router, events, ECS, app lifecycle, dispose/leak), TodoMVC integration (add, toggle, destroy, double-click edit, edit commit/cancel, filters, hash sync, footer, toggle-all, clear-completed, persistence, structure parity) and a full end-to-end journey that boots the real app through `src/todoapp/main.js`. | Nothing about visual fidelity in a browser, and nothing about paint cost. |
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

`src/framework/index.js` re-exports the whole public surface. It is the barrel, and it is also what the package name resolves to — see [Using the framework](#-using-the-framework) below.

### Design Principles
- **No Virtual DOM**: Avoid overhead of reconciliation.
- **Inversion of Control**: The framework manages the lifecycle; you provide the logic.
- **Zero Runtime Dependencies**: Every primitive is built from scratch using modern web APIs.

---

## 📦 Using the Framework

The package declares an `exports` map, so an external consumer imports it **by name** — no relative paths into `src/`, and no knowledge of the internal file layout:

```js
import { createElement, createSignal, createApp, mount, dispose } from 'mini-framework';

const [label, setLabel] = createSignal('hello');

const el = createElement(
  'div',
  { class: 'app' },
  createElement('span', label),          // signal -> surgical text update
  createElement('button', { onClick: () => setLabel('clicked') }, 'go'),
);

createApp({ root: () => el, container: document.getElementById('app') });
```

| Specifier | Resolves to | Use it for |
|---|---|---|
| `mini-framework` | `src/framework/index.js` | **The supported entry point.** All 15 public exports. |
| `mini-framework/framework` | `src/framework/index.js` | Same barrel, for a path-style specifier. |
| `mini-framework/framework/dom.js` | `src/framework/dom.js` | Single-module imports, for readers tracing one primitive. |
| `mini-framework/package.json` | `package.json` | Reading the version or the `exports` map at runtime. |

`package.json` also carries `main` (for tooling that predates `exports`) and a `files` allow-list, so `npm pack` produces a 22-file tarball containing `src/framework/`, the `src/todoapp/` reference app, `docs/FRAMEWORK.md`, `README.md` and `LICENSE` — no tests, configs or benchmarks.

**Consuming a source checkout without publishing.** From inside this repository, keep using the relative paths the app itself uses (`../framework/index.js` from `src/todoapp/`). To consume the repo without publishing, link it:

```bash
mkdir -p /tmp/my-app/node_modules
ln -s /path/to/mini-framework /tmp/my-app/node_modules/mini-framework
```

`import { createElement } from 'mini-framework'` then resolves through the `exports` map. (The one thing to be aware of: the framework guards its two dev-only `console.warn` diagnostics behind `import.meta.env.PROD`, so run the app through a bundler such as Vite — loading the source as a raw `<script type="module">` leaves `import.meta.env` undefined. See [`docs/FRAMEWORK.md`](docs/FRAMEWORK.md).)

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
├── tests/             # 🧪 Unit & Integration Tests (27 files, 379 tests)
├── docs/              # 📖 Requirements, specs, evidence & audit records
│   ├── requirements.md #   The original brief (READ-ONLY source of truth)
│   ├── audit.md        #   Target acceptance criteria
│   ├── FRAMEWORK.md    #   API Reference & Usage Guide  ← start here
│   ├── SDS.md          #   Technical Design Specification
│   ├── PRD.md          #   Product Requirements
│   ├── ticket-tracker.md # Requirement/audit coverage matrix & ticket log
│   ├── AUDIT-READINESS.md # Per-audit-question walkthrough with repro steps
│   ├── RETROSPECTIVE.md  # Engineering retrospective (AQ26, AQ27)
│   ├── HIGH-FREQUENCY-ARCHITECTURE.md # ECS / game-loop design notes
│   ├── AGENT_WORKFLOW.md  # Ticket-driven workflow used by contributors
│   ├── evidence/       #   Measured perf/runtime evidence + runnable bench/
│   ├── pr-messages/    #   One record per ticket
│   └── bomberman/      # Downstream design notes — NOT deliverables of this repo
├── .github/           # 🤖 CI workflow (lint, test, build, policy) + agent config
├── dist/              # 📦 Vite production build output (gitignored)
├── AGENTS.md          # Coding-agent instructions (READ-ONLY)
├── package.json       # Manifest, scripts and the `exports` entry point
├── vite.config.js     # Vite only: app root, dev server port, build outDir
├── vitest.config.js   # Vitest only: happy-dom environment, tests/** glob
├── biome.json         # Lint + format rules
├── bunfig.toml        # Bun runtime config (see the [test] note)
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
| **Structure** | Pass | DOM skeleton, ids and classes match the official TodoMVC markup. The stylesheet is `todomvc-app-css@2.4.3`: **the upstream rules are byte-identical**, and the file adds an 18-line provenance header plus 3 `biome-ignore-all` directives, making it 414 lines against upstream's 393. Enforced by `tests/todoStructure.test.js`. |
| **Behavior** | Pass | Add, toggle, destroy, double-click edit, edit commit/cancel, filters, hash sync, footer visibility, counter, toggle-all, clear-completed. Enforced by the `tests/todo*.test.js` suites. |
| **Reactivity** | Pass | Signal-based, no VDOM, surgical updates. Enforced by `tests/dom.test.js` and `tests/store.test.js`. |
| **Dependencies** | Pass | Zero runtime dependencies — no `dependencies` key in `package.json`, and `tests/compliance.test.js` also asserts no prohibited framework is imported anywhere under `src/`. Enforced by `tests/configHygiene.test.js` and `tests/compliance.test.js`. |
| **Consumability** | Pass | `package.json` declares `main`, an `exports` map and a `files` allow-list, so `import { createElement } from 'mini-framework'` resolves for an external user. Verified against a throwaway consumer package outside this repository, both symlinked and installed from `npm pack`. |
| **Persistence** | Pass | Todos survive a reload via `localStorage`. Enforced by `tests/todoPersistence.test.js`. |
| **Performance** | **Measured (JavaScript cost only)** | `bun run bench` runs the four scripts in `docs/evidence/bench/`, and [`docs/evidence/`](docs/evidence/README.md) publishes the numbers with the commands that reproduce them: DOM-mutation counts per update, effect-run counts, boot cost, and batched-vs-unbatched ratios. **Not measured**: browser paint time and FPS (happy-dom has no rasteriser), and any side-by-side against the React, Vue or Svelte TodoMVC builds — those implementations were never built here. |

No number in this table is asserted without a test or a runnable script behind it, and no performance figure is claimed that this repository does not actually produce. The limits above are stated again, in full, in [`docs/evidence/README.md`](docs/evidence/README.md) § *What is deliberately NOT claimed*.

Detailed tracking available in [docs/ticket-tracker.md](docs/ticket-tracker.md).

---

## 📚 Documentation Index

- **Start here**: [📦 Using the Framework](#-using-the-framework) in this file, then [docs/FRAMEWORK.md](docs/FRAMEWORK.md) for the full API. Both use the same `import { … } from 'mini-framework'` form.
- **Core Requirements**: [docs/requirements.md](docs/requirements.md)
- **Audit Checklist**: [docs/audit.md](docs/audit.md)
- **Framework API Guide**: [docs/FRAMEWORK.md](docs/FRAMEWORK.md) (Read this to learn how to use the framework)
- **Technical Spec**: [docs/SDS.md](docs/SDS.md)
- **Product Requirements**: [docs/PRD.md](docs/PRD.md)
- **High-Frequency Games/ECS**: [docs/HIGH-FREQUENCY-ARCHITECTURE.md](docs/HIGH-FREQUENCY-ARCHITECTURE.md)
- **Agent Workflow Template**: [docs/AGENT_WORKFLOW.md](docs/AGENT_WORKFLOW.md)
- **Downstream Bomberman Notes**: [docs/bomberman/](docs/bomberman/) — design sketches for a separate project. Not implemented here. Start with [docs/bomberman/bomberman-bonus-gate.md](docs/bomberman/bomberman-bonus-gate.md), which states claim by claim what this repository actually ships.
- **Bonus & Social Evidence**: [docs/evidence/README.md](docs/evidence/README.md) — measured performance, runtime cost and batching, with the runnable scripts behind every number.
- **Audit Readiness Walkthrough**: [docs/AUDIT-READINESS.md](docs/AUDIT-READINESS.md) — a per-question walkthrough of the functional audit, with manual repro steps and the named automated test for each.
- **Engineering Retrospective**: [docs/RETROSPECTIVE.md](docs/RETROSPECTIVE.md) — what we learned, what we got wrong, and a qualified recommendation for the rest of the school.

---

## ⚖️ License

Distributed under the **GPL-3.0 License**. See [LICENSE](LICENSE) for details.
