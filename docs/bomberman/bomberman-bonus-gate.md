# Bomberman Claim Status Gate

> **Purpose.** `AGENTS.md` places Bomberman outside this repository's deliverables: "Bomberman is treated as a second, downstream project that can consume this framework. Keep documentation in this repository focused on mini-framework deliverables and only include Bomberman content as optimization guidance."
>
> The `docs/bomberman/` files are therefore retained as downstream design notes. Because unchecked design prose reads like a feature list, this file states, claim by claim, what this repository actually ships. Read it before trusting any Bomberman-flavored assertion in this repo.
>
> **No game is implemented here.** There is no Ms. Ghostman game, map parser, ghost AI, scoring system, or network code anywhere in `src/`.

## Status legend

| Status | Meaning |
|---|---|
| **ENFORCED BY THIS REPO** | Real code in `src/framework/` (or `src/todoapp/`), covered by a Vitest test in `tests/`. |
| **GUIDANCE ONLY** | A real, working framework primitive, but the claimed *use* of it belongs to a downstream project and is not built or tested here. |
| **NOT PRESENT** | No code in this repository. Either a downstream project must write it, or the claim is simply false. |

## Claim-by-claim status

| Claim | Status | Evidence |
|---|---|---|
| `createLoop` — fixed-timestep loop, `fixedUpdate`/`render`, `start`/`stop` | **ENFORCED BY THIS REPO** | `src/framework/ecs.js:403`; `tests/ecs.test.js` |
| `ECSWorld` — entity/component/system container | **ENFORCED BY THIS REPO** | `src/framework/ecs.js:75`; `tests/ecs.test.js` |
| `batch` — coalesce effect notifications into one microtask commit | **ENFORCED BY THIS REPO** | `src/framework/store.js:70`; `tests/store.test.js`, `tests/batchWiring.test.js` |
| `EventBus` — `on`/`off`/`emit` application-level pub/sub | **ENFORCED BY THIS REPO** | `src/framework/events.js:36`; `tests/events.test.js` |
| `createApp({ root, container })` + `unmount()` | **ENFORCED BY THIS REPO** | `src/framework/app.js:86`; `tests/app.test.js` |
| `dispose(node)` — stop effects in a subtree and detach it | **ENFORCED BY THIS REPO** | `src/framework/dom.js:116`; `tests/disposeLeak.test.js` |
| `getElementEffects(element)` / `registerEffect(element, stop)` | **ENFORCED BY THIS REPO** | `src/framework/dom.js:69`, `src/framework/dom.js:48`; `tests/dom.test.js` |
| `requestAnimationFrame` used as the render clock | **GUIDANCE ONLY** | `createLoop` schedules `render` via rAF by default and allows injecting `scheduleFrame`/`cancelFrame`. A downstream game choosing to use it is not built or tested here. |
| Object pooling to avoid GC jank | **NOT PRESENT** | No pool helper exists in `src/framework/` and none is exported from the barrel. A pool is consumer code over plain `Map`/`Array` bookkeeping. |
| Render-intent commit phase / batched DOM writes | **NOT PRESENT** as framework API | The framework ships no commit helper, no render-intent queue, and no `RenderIntent` type. The paradigm is documented as a consumer-side pattern in [docs/HIGH-FREQUENCY-ARCHITECTURE.md](../HIGH-FREQUENCY-ARCHITECTURE.md) §4. |
| `commitRenderIntents`, `world.commit(...)`, `world.update(...)`, `world.entities`, `entity.ref` | **NOT PRESENT** | These identifiers appear in no source file. The real surface is `query([...])`, `getComponent`, and `runSystems(dt)`; entities are opaque integer IDs, so they cannot carry properties. |
| `router.navigate(path)` | **NOT PRESENT** | `createRouter` returns only `{ start, stop }` (`src/framework/router.js:11`). Marked deferred in [docs/PRD.md](../PRD.md) RTR-3. |
| `Component` base class / `component.js` | **NOT PRESENT** | No such file and no such export. Components are plain functions returning a `createElement` node; see [docs/SDS.md](../SDS.md) §2.5. |
| `onMount` / `onUpdate` / `onUnmount` lifecycle hooks | **NOT PRESENT** | No such hooks. Lifecycle is `createApp().unmount()` plus `dispose(node)`. |
| `localStorage` persistence | **ENFORCED BY THIS REPO**, but for TodoMVC only | `src/todoapp/persist.js:37` (`resolveStorage`, the only `localStorage` access point at `:39`), with the writer at `:274`; `tests/todoPersistence.test.js` (32 tests). The framework itself has no storage layer. A Bomberman high-score table is consumer work. |
| WebSockets client/server | **NOT PRESENT** | No networking code in `src/`. Required by the downstream brief, built nowhere. |
| Lobby, nickname entry, player counter, chat | **NOT PRESENT** | Required by [bomberman-req.md](bomberman-req.md) and [bomberman-audit.md](bomberman-audit.md); built nowhere. |
| Map parsing / ASCII blueprint to grid | **NOT PRESENT** | The ASCII level maps in [bomberman-prd.md](bomberman-prd.md) §8.1 have no parser. |
| Ghost AI, pathfinding, bomb/fuse/explosion logic, scoring | **NOT PRESENT** | Design prose only. |
| FPS targets (`>=60 FPS` at p95, no sustained >500 ms dip, no frame drop on pause) | **NOT PRESENT** as a verified property | This repository has **no benchmark script, no performance test, and no CI performance check**. Its Vitest suite (379 tests, 27 files, re-measured 2026-09-29) covers framework behavior and TodoMVC compliance only. |
| "Minimal paint operations" / "minimal layer promotion" | **NOT PRESENT** as a verified property | No automated check exists; the downstream audit asks a human to inspect DevTools traces. |
| "Keyboard-only controls" / "hold-to-move" | **NOT PRESENT** | Downstream acceptance criteria for a game that is not built. |
| Zero runtime dependencies | **ENFORCED BY THIS REPO** | `package.json` declares no `dependencies`; `tests/configHygiene.test.js` guards it. |

## Known documentation contradiction (unresolved)

[bomberman-prd.md](bomberman-prd.md) declares `Players: Single-player` in its header, while [bomberman-req.md](bomberman-req.md), [bomberman-audit.md](bomberman-audit.md), and [BOMBERMAN-ARCHITECTURE.md](BOMBERMAN-ARCHITECTURE.md) §5 all describe a 2-4 player WebSocket multiplayer game with a lobby and chat. The contradiction is flagged in both affected files and deliberately left unresolved, since the design decision belongs to the downstream project, not to this repository.
