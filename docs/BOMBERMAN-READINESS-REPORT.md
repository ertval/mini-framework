# Bomberman Readiness Report for mini-framework

Date: 2026-04-16

## 1. Scope and Inputs

This report evaluates whether the current mini-framework project structure is optimized to implement the Bomberman second app (plus the Ms. Ghostman ECS design already documented) in the easiest and best possible way.

Reviewed sources:
- README.md
- AGENTS.md
- docs/SDS.md
- docs/PRD.md
- bomberman-req.md
- bomberman-audit.md
- bomberman-prd.md

## 2. Executive Summary

Current status is documentation-first and not implementation-ready yet. The repository currently contains only docs and top-level requirement files, while the intended framework/app architecture assumes a code tree under src/ and tests/.

For Bomberman (multiplayer, websocket chat, 60 FPS, no canvas), the current architecture described in PRD/SDS is a good baseline for UI/state/routing, but it is not sufficient alone for high-frequency game simulation. The fastest path is:
- keep mini-framework as the UI shell and app orchestration layer,
- add a dedicated ECS game runtime package/module for deterministic fixed-step simulation,
- add a netcode layer (websocket client + state sync),
- keep rendering DOM-based with a strict render-intent + batched commit pipeline.

This hybrid approach preserves framework constraints while matching Bomberman performance and audit demands.

## 3. Gap Analysis

### 3.1 Structural Gap

Observed repository layout does not yet include:
- src/framework core files
- src/todoapp implementation
- tests folder
- package.json / vite config / lint/test setup files

Impact:
- no executable baseline to extend,
- no location to place Bomberman modules,
- no CI/perf verification path.

### 3.2 Product Scope Gap

Current PRD/SDS center on TodoMVC and generic VDOM ergonomics. Bomberman requirements add constraints that need explicit architectural support:
- multiplayer sessions (2-4 players)
- nickname lobby and waiting room
- websocket chat + realtime gameplay sync
- deterministic game loop and collision rules
- strict frame-time goals (~60 FPS, minimal paint/layer churn)

### 3.3 Runtime Model Gap

TodoMVC-style full app reactive updates are too coarse for game loops. For a game, full-tree diff every frame is expensive and risks frame drops.

Need:
- fixed-step simulation (e.g., 60 Hz or 30 Hz simulation with interpolation),
- selective DOM commits (transform/opacity/text only where possible),
- minimal allocation patterns to reduce GC spikes.

## 4. Recommended Target Structure

Create this structure to support both TodoMVC and Bomberman cleanly:

```text
mini-framework/
├── src/
│   ├── framework/
│   │   ├── vdom.js
│   │   ├── component.js
│   │   ├── store.js
│   │   ├── router.js
│   │   ├── events.js
│   │   ├── scheduler.js            # NEW: raf/microtask scheduler utilities
│   │   ├── perf.js                 # NEW: frame timing + instrumentation hooks
│   │   └── index.js
│   ├── todoapp/
│   │   └── ...
│   └── bomberman/
│       ├── app.js                  # app bootstrap
│       ├── index.html
│       ├── styles/
│       │   ├── game.css
│       │   └── hud.css
│       ├── ui/
│       │   ├── screens/
│       │   │   ├── NicknameScreen.js
│       │   │   ├── WaitingRoomScreen.js
│       │   │   ├── GameScreen.js
│       │   │   ├── PauseScreen.js
│       │   │   └── ResultScreen.js
│       │   └── components/
│       │       ├── Hud.js
│       │       ├── ChatPanel.js
│       │       └── PlayerCounter.js
│       ├── game/
│       │   ├── ecs/
│       │   │   ├── world.js
│       │   │   ├── entity.js
│       │   │   ├── components.js
│       │   │   └── queries.js
│       │   ├── systems/
│       │   │   ├── inputSystem.js
│       │   │   ├── movementSystem.js
│       │   │   ├── bombSystem.js
│       │   │   ├── explosionSystem.js
│       │   │   ├── collisionSystem.js
│       │   │   ├── powerUpSystem.js
│       │   │   ├── lifeSystem.js
│       │   │   ├── gameRuleSystem.js
│       │   │   ├── syncSystem.js
│       │   │   └── renderIntentSystem.js
│       │   ├── loop/
│       │   │   ├── fixedStepLoop.js
│       │   │   ├── time.js
│       │   │   └── frameBudget.js
│       │   ├── map/
│       │   │   ├── mapGenerator.js
│       │   │   ├── spawnRules.js
│       │   │   └── tiles.js
│       │   └── constants.js
│       ├── render/
│       │   ├── domRenderer.js
│       │   ├── spritePool.js
│       │   ├── layerManager.js
│       │   └── commit.js
│       ├── net/
│       │   ├── wsClient.js
│       │   ├── protocol.js
│       │   ├── roomState.js
│       │   └── reconnect.js
│       └── state/
│           ├── gameStore.js
│           ├── uiStore.js
│           └── selectors.js
├── tests/
│   ├── framework/
│   ├── bomberman/
│   │   ├── ecs/
│   │   ├── systems/
│   │   ├── net/
│   │   └── integration/
│   └── perf/
├── docs/
│   ├── FRAMEWORK.md
│   ├── PRD.md
│   ├── SDS.md
│   ├── BOMBERMAN-ARCHITECTURE.md   # NEW
│   ├── BOMBERMAN-PROTOCOL.md       # NEW
│   └── BOMBERMAN-READINESS-REPORT.md
└── ...
```

## 5. Framework-Level Optimizations Needed (Minimal and High-Impact)

These changes keep the framework generic and still optimize Bomberman implementation:

1. Add scheduler utilities in framework core
- Purpose: consistent requestAnimationFrame orchestration and optional task prioritization.
- Benefit: UI overlays, chat, and game commit can coordinate without race conditions.

2. Add perf instrumentation hooks
- Purpose: collect frame time, p95 FPS, long-frame streaks.
- Benefit: maps directly to bomberman-audit performance checks.

3. Add opt-in fine-grained subscription selectors to store
- Purpose: subscribe to slices instead of full state.
- Benefit: avoid unrelated rerenders (chat updates should not trigger game-grid rebuild).

4. Add event throttling/coalescing helpers
- Purpose: keyboard repeat and network bursts handling.
- Benefit: less input jitter and less GC pressure.

5. Support renderer bypass path for high-frequency entities
- Purpose: keep VDOM for static shell/UI, but update moving actors through direct batched DOM commit.
- Benefit: practical 60 FPS with DOM renderer in complex scenes.

## 6. ECS + DOM Performance Guidance (Implementation Rules)

1. Simulate and render separately
- Fixed-step simulation for deterministic game rules.
- Render interpolation on rAF.

2. Use render-intent objects
- Systems output compact render-intent deltas.
- Commit phase applies only changed transforms/classes/text.

3. Avoid layout-thrashing properties
- Prefer transform and opacity updates.
- Minimize writes to top/left/width/height during gameplay.

4. Pool entities and DOM nodes
- Reuse bomb/fire/power-up nodes with object pools.
- Avoid per-frame allocation where possible.

5. Keep static map and dynamic actors in separate layers
- Static map rendered once.
- Dynamic actors/hud updated incrementally.

6. Keep websocket handling decoupled from simulation
- Queue incoming packets.
- Apply at simulation boundaries, not in arbitrary callbacks.

## 7. Multiplayer and Chat Readiness Requirements

To satisfy bomberman-req/audit requirements, add explicit modules and contracts:

1. Room/lobby state machine
- States: NICKNAME -> WAITING -> COUNTDOWN -> PLAYING -> GAME_OVER.

2. Protocol contract
- Message families:
  - lobby: join, leave, count, countdown
  - chat: message, ack
  - gameplay: input, snapshot, event, death, power-up

3. Clock/tick strategy
- Server-authoritative or lockstep hybrid must be chosen and documented.
- Include reconnect and late-join policy.

4. Anti-desync checks
- Versioned snapshots and sequence IDs.
- Drift detection and corrective resync path.

## 8. Documentation Optimizations

Current docs are strong for TodoMVC but should be extended for Bomberman-specific implementation clarity:

1. Add docs/BOMBERMAN-ARCHITECTURE.md
- ECS world model, system order, loop timing, render pipeline.

2. Add docs/BOMBERMAN-PROTOCOL.md
- websocket event schema and lifecycle flow.

3. Update README.md
- two-app architecture: TodoMVC (framework demo) + Bomberman (stress/perf demo).
- run commands for each app.

4. Update AGENTS.md with game constraints appendix
- preserve existing framework constraints and add game-loop/perf rules.

## 9. Priority Plan (Easiest Best Path)

Phase 1: Bootstrap executable baseline
- create framework and TodoMVC code tree as already specified.
- establish bun/vite/vitest/biome pipeline.

Phase 2: Add Bomberman app shell
- nickname screen, waiting room, websocket chat, player counter.
- route/state wiring only.

Phase 3: Add ECS core and fixed-step loop
- world/entities/components/systems + deterministic update order.

Phase 4: DOM renderer optimization
- render-intent + batched commit + pooling + perf hooks.

Phase 5: Multiplayer sync hardening
- protocol versioning, drift correction, reconnect behavior.

Phase 6: Audit and perf verification
- automated checks for gameplay and manual checklist for paint/layer/FPS.

## 10. Conclusion

The current documented mini-framework direction is a solid foundation, but not yet optimized by itself for a multiplayer Bomberman-grade game loop.

Best implementation strategy is not replacing the framework; it is layering ECS runtime and websocket modules around it while keeping mini-framework for UI composition and app lifecycle. With the structural and runtime optimizations above, the project can satisfy both:
- framework purity constraints (no external frameworks/canvas/webgl), and
- Bomberman performance and multiplayer audit requirements.
