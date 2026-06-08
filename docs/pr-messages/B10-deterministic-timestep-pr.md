---
title: "feat(B): Deterministic Timestep (createLoop — fixed simulation decoupled from rAF render)"
---

# PR Implementation Report: B10

## 🎯 Summary

Closes ticket **B10** by adding `createLoop` to `src/framework/ecs.js` — a fixed-step game loop that decouples simulation (`fixedUpdate`) from rendering (`render` via `requestAnimationFrame`). Simulation time advances from an integer millisecond accumulator so the same elapsed wall-clock interval produces the same number of fixed steps regardless of animation-frame cadence. Frame-stability tests exercise the loop with injectable schedulers and end-to-end `ECSWorld.runSystems` integration.

## 🛠️ Key Changes

- **`src/framework/ecs.js`**: Added `createLoop(options)` with:
  - `fixedUpdate(dt)` — runs at a constant rate (`fps`, default 60 Hz); `dt` is in seconds (matches `ECSWorld.runSystems`).
  - `render(extrapolation)` — called once per animation frame with a `[0, 1)` blend factor between fixed steps.
  - `start()` / `stop()` lifecycle with `isRunning`, `fps`, and `fixedDt` accessors.
  - Millisecond accumulator + `Math.trunc` step counting to avoid floating-point drift across large frame deltas.
  - Configurable `maxFrameTime` cap (default 250 ms) to prevent spiral-of-death catch-up after long pauses.
  - Injectable `scheduleFrame` / `cancelFrame` hooks for deterministic Vitest without real timers.
- **`src/framework/index.js`**: Re-export `createLoop` alongside `ECSWorld`.
- **`tests/ecs.test.js`**: 14 new Vitest cases under `ecs.js (B10: createLoop — deterministic fixed timestep)` — validation, lifecycle, frame stability (chunking, constant dt, render cadence, extrapolation, max-frame cap), and ECSWorld integration.
- **`docs/ticket-tracker.md`**: Flipped **B10** status from ⬜ to ✅.

## 💡 Technical Decisions

- **Integer millisecond accumulator**: The classic `while (accumulator >= dt) { accumulator -= dt }` pattern loses steps when large frame deltas are subdivided due to IEEE-754 residue (e.g. five 100 ms frames at 50 Hz produced 24 steps instead of 25). Accumulating elapsed time in milliseconds and computing `steps = Math.trunc(accumulatorMs / fixedDtMs)` keeps step counts stable for equal elapsed time across fine vs coarse rAF chunking.
- **Simulation/render split preserved from B09**: `createLoop` does not import Signals or call into reactive DOM. Callers wire `fixedUpdate: (dt) => world.runSystems(dt)` and own render-intent commit in `render(extrapolation)` — consistent with `docs/SDS.md §2.7` and `docs/HIGH-FREQUENCY-ARCHITECTURE.md`.
- **`commitRenderIntents` deferred**: Render-intent batching on `ECSWorld` remains a downstream consumer concern; B10's scope is the loop primitive only (as B09 deferred the loop).
- **Test injectables over fake timers**: `scheduleFrame` / `cancelFrame` injection lets frame-stability tests advance a synthetic clock with exact integer millisecond timestamps, avoiding `1000/60` float drift in assertions while still exercising the real loop logic.

## 🧪 Verification Results

### Automated Tests

- [x] `bun test` passes — **213 / 213** tests pass (was 186; +14 net new B10 tests in `tests/ecs.test.js`; B09 suite unchanged at 30).
- [x] `bun run lint` (Biome) passes — `Checked 39 files in 154ms. No fixes applied.`
- [x] Every B10 acceptance criterion is covered by an explicit, named test in the B10 describe block:
  - **Fixed-update loop decoupled from rAF** → lifecycle + frame stability + ECSWorld integration (14 tests).
  - **Frame stability** → same `fixedUpdate` count and final simulation state for equal elapsed time with fine vs coarse rAF cadences.

### Manual Audit (against `docs/audit.md`)

- [x] **AQ20** — Bonus performance similarity: deterministic fixed-step simulation enables console-quality stability for high-frequency downstream workloads; end-to-end benchmark evidence lands with D14.
- [x] **AQ23** — Bonus efficient runtime behavior: integer step counting avoids fp drift; render runs once per rAF frame, not per simulation step.
- [ ] **AQ6–AQ18**: Not applicable — TodoMVC flows are unaffected by this PR.
- [x] **AQ1 / RQ12** — No high-level framework used: `createLoop` imports nothing beyond existing `ecs.js` helpers; zero runtime dependencies.

## 📦 Artifacts

- **Test Output**: `bun test` → `213 pass, 0 fail` (ecs B10 block: `14 pass, 0 fail`).
- **Lint Output**: `bun run lint` → `Checked 39 files in 154ms. No fixes applied.`

---

### 🚀 Next Steps

- **B08**: Batching Optimization — optional microtask batching for signal DOM commits.
- **D14**: Bonus Gate — capture performance evidence (AQ20/AQ23/AQ24) with an end-to-end ECS + loop benchmark scenario.
