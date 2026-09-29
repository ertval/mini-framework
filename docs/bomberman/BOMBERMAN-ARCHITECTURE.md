# BOMBERMAN ARCHITECTURE — mini-framework

> **Date:** 2026-04-16
> **Project:** Ms. Ghostman / Bomberman
>
> ---
>
> **SCOPE AND STATUS — read before using this document.**
>
> This is a **downstream consumer design sketch**, not a specification this repository implements. `AGENTS.md` places Bomberman outside this repository's deliverables: the delivered work is `docs/requirements.md`, `docs/audit.md`, and the TodoMVC app. No Bomberman game, map, AI, or network code exists in `src/`.
>
> The only things below that this repository actually ships are the framework primitives named in §2 and §3: `ECSWorld` and `createLoop` from `src/framework/ecs.js`, plus the signal/element APIs in `src/framework/dom.js` and `src/framework/store.js`. Everything else in this document — the systems, the render-intent commit phase, object pooling, the `NetworkSystem`, the AI — is **consumer-side guidance a downstream project must build itself**. See [bomberman-bonus-gate.md](bomberman-bonus-gate.md) for a claim-by-claim status table.
>
> **Unresolved contradiction.** This file and `bomberman-prd.md` describe multiplayer (2-4 players, WebSockets, lobby, chat, player counter) per [bomberman-req.md](bomberman-req.md) and [bomberman-audit.md](bomberman-audit.md), but `bomberman-prd.md` still declares `Players: Single-player` in its header. That contradiction is flagged, not silently resolved — the single-player declaration is a stale header line in a downstream design note, and nothing in this repository depends on either reading.

## 1. Core Architecture Pattern

To hit the strict **60 FPS** requirement using ONLY DOM nodes (no Canvas, no WebGL), the game relies on an **Entity Component System (ECS)** with a fully decoupled **Fixed-Step Simulation Loop** and a **Render Phase**.

The UI layer (menus, HUD) utilizes the `mini-framework`'s signal-based `dom.js` and `store.js` reactivity. The game simulation *bypasses* the reactive tree entirely for high-frequency object updates.

## 2. ECS Concepts

These four definitions match the real `ECSWorld` API in `src/framework/ecs.js`. Read the constraints literally — the implementation validates all of them and throws `TypeError` otherwise.

1. **Entity**: An **opaque integer ID** (e.g. `104`) returned by `createEntity()`. It is a `number`: it has no logic, no data, and **no properties of its own**. IDs are monotonic and never reused.
2. **Component**: A **plain object** attached to an entity under a name (e.g. `Position`, `Velocity`, `Sprite`, `FuseTimer`). `addComponent(entity, name, data)` **rejects arrays** — `data` must pass `isPlainObject`, so `[0, 0]` throws `TypeError: ECSWorld.addComponent: data must be a plain object`. The object is stored **by reference**, so systems mutate it in place rather than reassigning it.
3. **System**: A **descriptor object** registered with `addSystem({ name?, components, update })`, where `components` is a non-empty array of component names forming the query signature and `update(dt, entities)` is the function. Passing a bare function throws `TypeError: ECSWorld.addSystem: system must be a plain object`. On each `runSystems(dt)` tick, `update` receives the timestep in seconds and a **snapshot** of `[{ entity, components }]` for every entity carrying *all* the signature's components. `name` is optional and defaults to `'anonymous'`.
4. **World**: The `ECSWorld` container unifying Entities, Component stores, and Systems. Public surface: `entityCount`, `systemCount`, `createEntity`, `hasEntity`, `destroyEntity`, `addComponent`, `removeComponent`, `getComponent`, `hasComponent`, `query`, `addSystem`, `removeSystem`, `runSystems`. **There is no public `entities` collection and no `update()` or `commit()` method** — iterate with `query([...])`, read a component with `getComponent`, and tick with `runSystems(dt)`.

## 3. Game Loop & Separation of Concerns

We employ a "Game Loop" pattern standard to modern physics engines:

```javascript
import { createLoop } from '../framework/index.js';
// Import from the barrel. `../framework/ecs.js` is an internal deep path and
// is not a supported import for a downstream consumer.

createLoop({
  fps: 60,
  
  // 1. FIXED UPDATE (Simulation)
  // Runs at exactly 1000/60 ms. Mutates game state. Completely independent of frame-rate.
  // `world.runSystems(dt)` is the only way to tick registered systems.
  fixedUpdate: (dt) => {
    world.runSystems(dt); // dt in SECONDS
  },

  // 2. RENDER (Batched DOM Write)
  // Runs on browser `requestAnimationFrame`. Applies direct DOM manipulations.
  // `commitSprites` is CONSUMER CODE — the framework has no commit helper.
  render: (extrapolation) => { // extrapolation (0..1) smooths movement between frames
    commitSprites(world, extrapolation);
  },
}).start();
```

`createLoop` returns `{ start, stop, isRunning, fps, fixedDt }`, so the instance must be kept to call `stop()` later. Both `fixedUpdate` and `render` are required callbacks; omitting either throws `TypeError`.

## 4. Render Intents & Performance

Updating DOM elements directly inside the `fixedUpdate` simulation causes **Layout Thrashing**. In a Svelte-like setup, triggering atomic signal setters 600 times a second (e.g. 10 ghosts * x/y coords * 60fps) floods the task queue.

Instead, the **consumer should follow** the **Render Intent** paradigm. The framework does not implement it: there is no commit helper, no render-intent queue, and no `RenderIntent` type in `src/framework/`. The consumer supplies the whole commit phase as an ordinary `render` callback.

1. Game grid nodes are pre-instantiated. A consumer **Object Pool** reuses them to prevent Garbage Collector (GC) drops. There is no pool helper in the framework; a pool is consumer code over plain `Map`/`Array` bookkeeping.
2. The consumer's commit function keeps direct references (`HTMLElements`) to the active sprites. Because entities are **opaque integer IDs** and cannot carry properties, the consumer maps IDs to nodes itself — `Map<entityId, HTMLElement>`. See [docs/HIGH-FREQUENCY-ARCHITECTURE.md](../HIGH-FREQUENCY-ARCHITECTURE.md) §4 for a worked example.
3. Once per Frame (`render` phase), the consumer writes batched CSS transforms:
   ```javascript
   for (const { entity, components } of world.query(['Position', 'Sprite'])) {
     const node = spriteNodes.get(entity);
     if (node === undefined) continue;
     node.style.transform = `translate(${components.Position.x}px, ${components.Position.y}px)`;
     node.style.opacity = components.Sprite.invincible ? 0.5 : 1;
   }
   ```

## 5. Network Sync (Multiplayer)

*Not implemented in this repository — guidance for a downstream project.*

* **Architecture**: Server-Authoritative with Client Side Prediction.
* **WebSockets**: The consumer's `NetworkSystem` reads packets from a queue filled asynchronously by `ws.onmessage`. The framework has no networking code and no `NetworkSystem`.
* **State Sync**: Uses snapshot interpolation. When a server message dictates an explosion or a ghost kill, the local ECS resolves it in the next `fixedUpdate` frame, then the consumer emits an `EventBus` marker (`EventBus.emit` / `EventBus.on` from `src/framework/events.js`) to update the Reactive HUD, e.g. deducting lives via a Signal update.

