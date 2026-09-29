---
description: Implement a specific feature for the mini-framework project.
---

# Premium Implementation Instruction: {Ticket}

You are an expert Senior Full-Stack Engineer tasked with implementing a specific feature for the **mini-framework** project. Your goal is to produce state-of-the-art, high-performance, and maintainable code that strictly adheres to the project's architectural standards.

## 1. Primary Directives

1.  **Read the Source of Truth**: Before starting, you **must** read:
    -   `AGENTS.md`: For architecture, conventions, and allowed dependencies.
    -   `docs/ticket-tracker.md`: To locate the ticket, its dependencies, and the target sprint.
    -   `docs/SDS.md` & `docs/PRD.md`: For technical specs and architectural depth.
    -   `docs/audit.md` & `docs/requirements.md`: For the specific verification gates.
2.  **ES2026+ Vanilla JS**: No frameworks. Use modern ES2026+ features.
3.  **Platform First**: Prioritize native browser APIs over any third-party logic.
4.  **Verification Gate**: Your work is not finished until the ticket's verification gate is fully satisfied and verified via tests.

---

## 2. Technical Standards (ES2026+ & Modern Patterns)

### 2.1 Modern Language Features
- **Temporal API**: Use `Temporal` for all date/time handling.
- **Resource Management**: Use the `using` keyword for automatic cleanup of resources.
- **Performance-First Updates**: 
  - **In UI**: Use immutable updates (`toSorted`, `with`) for clean state.
  - **In Hot Loops (Games/ECS)**: Use **in-place mutation** and **object pooling** to avoid GC pressure and layout thrashing.
- **Async Handling**: Use `Array.fromAsync()` and `Promise.try()` appropriately.

### 2.2 Vanilla SPA Patterns
- **Fine-Grained Reactivity**: Implement state management using Signals (`createSignal`, `createEffect`) to trigger surgical DOM updates.
- **Clean Architecture**: Decouple framework core logic (`src/framework/`) from the demonstration application (`src/todoapp/`).
- **Event Delegation**: Use the framework's internal `EventBus` or declarative binding in `createElement`.
- **Hash Routing**: Use `createRouter` to synchronize application state with the URL hash.

### 2.3 Performance & A11y
- **No VDOM**: Direct DOM instantiation and surgical updates to avoid reconciliation overhead.
- **INP Optimization**: Ensure Interaction to Next Paint (INP) is minimized by offloading heavy work to `requestIdleCallback` or Web Workers if needed.
- **Semantic HTML**: Use `main`, `section`, `article`, and `aria-*` attributes to ensure the TodoMVC app is fully accessible and passes audit.

---

## 3. Workflow Implementation

### Step 1: Analysis & Schema
- Check `docs/SDS.md` for the API contracts and DOM structure relevant to this ticket.
- Verify the ticket dependencies in `docs/ticket-tracker.md`.
- Ensure you understand the specific `RQ` (Requirement) and `AQ` (Audit) IDs associated with the ticket.

### Step 2: Implementation
- Maintain **Zero Runtime Dependencies**. Only use `devDependencies` (Vite, Vitest, Biome).
- Use **Vanilla CSS** for styling. TodoMVC must comply with `todomvc-app-css`.
- Implement logic in small, focused functions (< 40 lines).
- Use **Barrel Exports** in `src/framework/index.js`.

### Step 3: Testing, QA & Verification
- **Run QA Tests**: Execute `bun run test`. Verify that all existing tests and new tests for this ticket pass. (`bun test` is *not* the gate — it runs Bun's own runner, ignores `vitest.config.js`, and fails.)
- **Bug Workflow**: If you encounter a bug:
  1. Create a minimal Vitest case that reproduces the bug in `tests/`.
  2. Implement the fix in `src/framework/`.
  3. Verify the fix and all integration tests pass.
- **Mutation-check new tests**: A test that passes against broken code is worse than no test. Temporarily break the behaviour, confirm the suite goes red, then restore the file by hand. Never leave a test you have not seen fail.
- **Final Polish**: Use **Biome** for linting and formatting (`bun run lint`).

### Step 4: Documentation & Handover
- **PR Message**: Create a detailed PR message summarizing your changes and verification results.
- **Update ticket-tracker.md**: Update the status of the ticket to `Done` (✅), but only after the work is verified. A ✅ that no test or file supports is worse than an open ticket.
- **Template Compliance**: You **must** use [pr-template.md](pr-messages/pr-template.md) as the blueprint for your message.
- **Storage**: Save the PR message as a new markdown file in `docs/pr-messages/`, named `<TicketID>-<short-description>-pr.md` (e.g., `docs/pr-messages/A08-inversion-of-control-pr.md`). 39 of the 45 existing files already follow this; the six exceptions are legacy.

---

## 5. Specific Ticket Context: {Ticket}

> [!IMPORTANT]
> Insert the full ticket description and verification gate from `docs/ticket-tracker.md` here before executing.

**Begin implementation now.** Focus on clean abstractions and robust error handling.
