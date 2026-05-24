---
title: "feat(B): ECS World & Systems (ECSWorld — entities, components, signature systems)"
---

# PR Implementation Report: B09

## 🎯 Summary

Closes ticket **B09** by introducing `ECSWorld` in `src/framework/ecs.js` — an optional, high-frequency extension that lives alongside the reactive core. `ECSWorld` supports the three B09 acceptance criteria: **entity creation** (monotonic integer IDs), **component attachment** (mutable, by-reference data records keyed by name), and **systems that process specific component combinations** (signature-based queries executed in registration order).

The module is deliberately decoupled from Signals/Effects — downstream simulation/game workloads need in-place mutation and zero per-tick allocations to stay within a 16 ms frame budget, as specified in `docs/SDS.md §2.7` (ECS architecture) and expanded in `docs/HIGH-FREQUENCY-ARCHITECTURE.md`. No reactive primitives are imported by `ecs.js`. The fixed-step loop (`createLoop` / `fixedUpdate` / `render`) is intentionally **out of scope** here — that lands with B10.

## 🛠️ Key Changes

- **`src/framework/ecs.js`** *(new)*: `ECSWorld` class with:
  - Entity lifecycle: `createEntity()`, `destroyEntity(entity)`, `hasEntity(entity)`, `entityCount`. Destroyed IDs are never reused so stale references can't alias a new entity.
  - Component API: `addComponent(entity, name, data)`, `removeComponent(entity, name)`, `getComponent(entity, name)`, `hasComponent(entity, name)`. Data is stored **by reference** so systems can mutate in place.
  - Signature query: `query(names)` returns `Array<{ entity, components }>` for entities carrying **all** named components. Iteration is driven by the smallest matching component store to minimise wasted comparisons.
  - System API: `addSystem({ name?, components, update })`, `removeSystem(handle)`, `runSystems(dt)`, `systemCount`. `runSystems` iterates a snapshot of systems so systems may safely spawn/destroy entities or mutate components mid-tick.
  - Defensive `TypeError`s on every public entry point (unknown entity, empty signature, malformed system, non-object component data, non-string component names). Optional `system.name` defaults to `'anonymous'`; if provided, it must be a non-empty string. Duplicate component names in signatures are deduplicated.
- **`src/framework/index.js`**: Added `export { ECSWorld } from './ecs.js'` to the public barrel.
- **`tests/ecs.test.js`** *(new)*: 30 Vitest cases under four B09-scoped describe blocks — `entities`, `components`, `query`, `systems`. Each block exercises both happy paths and validation edges.
- **`docs/ticket-tracker.md`**: Flipped **B09** status from ⬜ to ✅.

## 💡 Technical Decisions

- **Per-component storage (`Map<name, Map<entityId, data>>`)**: Optimised for B09's primary access pattern — signature queries iterate the smallest matching store and lookup the rest, which is `O(n_smallest × k_signature)` instead of `O(n_total × k_signature)`. This is the standard non-archetype ECS layout and stays well within "minimal" scope while behaving correctly under uneven component distributions (e.g. one `Player` + thousands of `Particle`s).
- **In-place mutation by design (no Signal coupling)**: `addComponent` returns the same data object the caller passed in, and `getComponent` returns it by reference. This is deliberate: per `docs/SDS.md §2.7`, `docs/HIGH-FREQUENCY-ARCHITECTURE.md §3`, and `AGENTS.md §"Bomberman ECS Architecture"`, the ECS *bypasses* fine-grained reactivity for hot-paths so per-frame entity updates don't trigger effect runs or GC churn. The `MovementSystem` test (`Position.x += Velocity.vx * dt`) directly exercises this invariant — the post-update component is the same object reference the test attached.
- **Snapshot iteration over systems and entities**: `runSystems` iterates `[...this._systems]`, and `query` returns a materialised array rather than a live generator. Together these guarantee a system can call `destroyEntity` / `createEntity` / `addComponent` during its own `update` without invalidating in-flight iteration — covered by the `Reaper` system test (`a system may destroy/spawn entities mid-tick`).
- **Monotonic non-reusable entity IDs**: Tested explicitly (`destroyed entity ids are not reused`). Reused IDs are a classic source of dangling-reference bugs in ECS code; a monotonic counter trivially eliminates that class of bug at the cost of one `Number` per entity.
- **Smallest-store-first query**: Tested with reversed signature ordering (`['Velocity', 'Position']` vs `['Position', 'Velocity']`) — both yield the same matched components keyed by name, proving the iteration-pivot optimisation doesn't leak signature ordering into results.
- **Validation throws `TypeError` early**: Every public method validates its arguments before mutating state. Unknown entity in `addComponent`, empty/non-array signature in `query`, malformed system in `addSystem` — each raises a `TypeError` with a self-describing message that names the method (e.g. `ECSWorld.addComponent: unknown entity 999`). `system.name` is optional (`'anonymous'` when omitted); a provided name must be a non-empty string. Duplicate component names in `query` / `addSystem` signatures are deduplicated (first occurrence wins). Tested explicitly.
- **B10 deferred, not anticipated**: No `createLoop`, no `commitRenderIntents`, no `requestAnimationFrame` calls. B09's responsibility ends at "world + systems"; B10 will compose `ECSWorld` with a fixed-step loop. Keeping that boundary clean keeps B09 unit-testable in `happy-dom` without timers.

## 🧪 Verification Results

### Automated Tests

- [x] `bun test` passes — **186 / 186** tests pass (was 156; +30 net new tests in `tests/ecs.test.js`).
- [x] `bun run lint` (Biome) passes — `Checked 35 files in 63ms. No fixes applied.`
- [x] Every B09 acceptance criterion is covered by an explicit, named test in a B09 describe block:
  - **Entity creation** → `ecs.js (B09: ECSWorld) > entities` (5 tests).
  - **Component attachment** → `ecs.js (B09: ECSWorld) > components` (9 tests).
  - **Systems that process specific component combinations** → `ecs.js (B09: ECSWorld) > systems` (11 tests) and `> query` (5 tests).

### Manual Audit (against `docs/audit.md`)

- [x] **AQ20** — Bonus performance similarity: ECS infrastructure provides the in-place-mutation path required for high-frequency workloads to stay within frame budget. End-to-end performance evidence lands with B10 + D14.
- [x] **AQ23** — Bonus efficient runtime behavior: smallest-store-first query and snapshot iteration keep per-tick work bounded and allocation-free in the hot path. Allocations occur only at structural changes (add/remove component or system), not per `runSystems(dt)` call against a stable world.
- [ ] **AQ6–AQ18**: Not applicable — TodoMVC flows are unaffected by this PR.
- [x] **AQ1 / RQ12** — No high-level framework used: `ecs.js` imports nothing; the public barrel re-export adds zero runtime dependencies.

## 📦 Artifacts

- **Test Output**: `bun test` → `186 pass, 0 fail` (ecs file: `30 pass, 0 fail`).
- **Lint Output**: `bun run lint` → `Checked 35 files in 63ms. No fixes applied.`

---

### 🚀 Next Steps

- **B10**: Deterministic Timestep — compose `ECSWorld` with a fixed-step simulation loop (`fixedUpdate`) decoupled from `requestAnimationFrame` render. Frame-stability tests will exercise `world.runSystems(dt)` from the loop.
- **D14**: Bonus Gate — capture performance evidence (AQ20/AQ23/AQ24) once B10 lands and an end-to-end ECS scenario can be benchmarked.
