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
Runs the full Vitest suite (Unit + Integration).
```bash
bun test
```

### 5) Quality Gates (Lint & Format)
We use [Biome](https://biomejs.dev/) for strict code quality and formatting.
```bash
bun run lint      # Check for errors and formatting issues
bun run fix       # Automatically fix safe errors
bun run format    # Enforce standard formatting
```

---

## 🏗️ Architecture & Theory

### System Overview
The framework implements **Fine-Grained Reactivity** using Signals. Unlike Virtual DOM frameworks, it performs **surgical DOM updates** by tracking dependencies at the attribute/text-node level.

```mermaid
graph TD
    App[TodoMVC Application] -->|Uses| Core[mini-framework API]
    
    subgraph "Framework Core"
        Core --> DOM[dom.js: createElement/mount]
        Core --> Store[store.js: createSignal/createEffect]
        Core --> Router[router.js: createRouter]
        Core --> Events[events.js: EventBus]
    end
    
    DOM -->|Direct Manipulation| RealDOM[Browser Real DOM]
    Store -->|Triggers| DOM
    Router -->|Updates State| Store
```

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
│   └── todoapp/       # 🍎 TodoMVC Reference Implementation
├── tests/             # 🧪 Unit & Integration Tests
├── docs/              # 📖 Requirements & Specifications
│   ├── audit.md       # Target acceptance criteria
│   ├── SDS.md         # Technical Design Specification
│   └── FRAMEWORK.md   # API Reference & Usage Guide
├── package.json       # Project configurations
└── README.md          # You are here
```

---

## 🛠️ Developer Workflow

The implementation follows a **Ticket-Driven Development** (TDD) approach as outlined in [docs/ticket-tracker.md](docs/ticket-tracker.md).

### feature/Fix Sequence:
1.  **Analyze**: Check requirements in `docs/requirements.md` and audit gates in `docs/audit.md`.
2.  **Plan**: Identify the ticket in [ticket-tracker.md](docs/ticket-tracker.md) and check dependencies.
3.  **Implement**: Write ES2026+ code in `src/framework/` or `src/todoapp/`.
4.  **Verify**:
    -   Pass automated tests: `bun test`
    -   Pass quality gates: `bun run lint`
    -   Pass manual audit: Verify behaviors in `docs/audit.md`.
5.  **Document**: Update `docs/FRAMEWORK.md` if any public API changes.

---

## 🧪 Compliance Status

| Gate | Status | Description |
|---|---|---|
| **Structure** | ✅ | Matches TodoMVC canonical HTML/CSS. |
| **Reactivity** | ✅ | Signal-based, no VDOM, surgical updates. |
| **Dependencies** | ✅ | Zero runtime dependencies. |
| **Performance** | ⚡ | Optimized for high-frequency updates. |

Detailed tracking available in [docs/ticket-tracker.md](docs/ticket-tracker.md).

---

## 📚 Documentation Index

- **Core Requirements**: [docs/requirements.md](docs/requirements.md)
- **Audit Checklist**: [docs/audit.md](docs/audit.md)
- **Framework API Guide**: [docs/FRAMEWORK.md](docs/FRAMEWORK.md) (Read this to learn how to use the framework)
- **Technical Spec**: [docs/SDS.md](docs/SDS.md)
- **High-Frequency Games/ECS**: [docs/HIGH-FREQUENCY-ARCHITECTURE.md](docs/HIGH-FREQUENCY-ARCHITECTURE.md)

---

## ⚖️ License

Distributed under the **GPL-3.0 License**. See [LICENSE](LICENSE) for details.
