# High-Frequency Application Architecture — mini-framework

> Date: 2026-04-16
> Scope: Guidelines for games, simulations, and real-time interactive apps.
>
> **Status of this document.** The framework supplies exactly two things for this workload: `createLoop` (fixed-step clock) and `ECSWorld` (entity/component/system container). Both live in `src/framework/ecs.js` and are covered by `tests/ecs.test.js`. Everything else described below — the render-intent commit phase, object pooling, sprite DOM side tables — is **consumer-side guidance**: a pattern a downstream project writes for itself. The framework ships no commit helper and no pool. For a claim-by-claim status table see [docs/bomberman/bomberman-bonus-gate.md](bomberman/bomberman-bonus-gate.md).

## 1. Objective

To support workloads that require consistent 60+ FPS while managing thousands of state updates per second. While `mini-framework` is built on fine-grained reactivity (Signals), high-frequency entity motion requires a specialized "Commit" pattern to bypass the overhead of reactive dependency tracking for every pixel move.

## 2. The Game Loop Pattern (Fixed Timestep)

For games and simulations, never use `createEffect` to drive high-frequency motion. Instead, use a decoupled loop:

1.  **Simulation (`fixedUpdate`)**: Runs at a fixed interval (e.g., 60Hz). Ideal for physics and collision.
2.  **Interpolation/Extrapolation**: Used to smooth movement between fixed updates.
3.  **Render Commit (`render`)**: Runs on `requestAnimationFrame`. Performs surgical, batched DOM writes.

```javascript
import { ECSWorld, createLoop } from '../framework/index.js';

const world = new ECSWorld();

const loop = createLoop({
  fixedUpdate: (dt) => {
    // ❌ WRONG: allocating a fresh array of entities every tick -> GC pressure
    // ✅ RIGHT: in-place mutation. `runSystems(dt)` hands each system a snapshot
    //          of matching entities together with their component objects,
    //          which are stored by reference and are safe to mutate in place.
    world.runSystems(dt);
  },
  render: (extrapolation) => {
    // Consumer-owned commit phase (see §4). No signals in the hot path.
    commitSprites(world, extrapolation);
  },
});

loop.start();
```

Import from the barrel (`src/framework/index.js`), never from a deep path such as `../framework/ecs.js`: the barrel is the only supported public surface, so a deep-path import is an unsupported internal detail that breaks as soon as the file layout moves — and it is unusable for a downstream consumer who does not share this directory layout.

`createLoop` returns `{ start, stop, isRunning, fps, fixedDt }`. `fixedUpdate` receives `dt` in **seconds**, matching `ECSWorld.runSystems(dt)`. `render` receives the frame extrapolation in `0..1` — the fraction of a fixed step still left in the accumulator. Both callbacks are required: omitting one, or passing a non-function, throws `TypeError`.

## 3. Immutability vs. Performance

In traditional UI development, immutability helps with change detection and debugging. In **high-frequency loops**, it is often the enemy of performance due to:
- **GC Pressure**: Frequent allocations (new objects/arrays) trigger Garbage Collection pauses.
- **CPU Overhead**: Cloning large state trees every 16ms is wasteful.

**Guideline**: 
- Use **Signals & Immutability** for UI components (HUD, Menus, Counters). This half is framework API: `createSignal`, `createEffect`, `createStore`, `batch`.
- Use **Mutable State & Object Pools** for Game Entities (Players, Projectiles, Particles). The in-place mutation half is a framework guarantee — `ECSWorld.addComponent` stores the data object **by reference**, so a system can write `Position.x += …` with zero allocation per tick. **Object pooling is not a framework capability**: there is no pool helper in `src/framework/` and none is exported from the barrel. A pool is consumer code built on plain `Map`/`Array` bookkeeping.

## 4. Render Intent Optimization

For movement, avoid updating the DOM through Signal subscriptions. Instead, obtain a direct reference to the node and mutate CSS properties directly.

**Entity identity is the constraint that shapes this pattern.** In `ECSWorld` an entity is an **opaque integer ID** returned by `createEntity()`. It is a `number`, not an object, so it cannot carry properties: `entity.ref = sprite` either throws in strict mode or silently does nothing. The framework has no entity object, no entity handle class, and no way to hang a `ref` off an entity. The supported way to reach a node from an entity ID is to look the ID up in a side table the **consumer** owns:

```javascript
import { createElement, dispose } from '../framework/index.js';

// Consumer-owned side table: entityId -> HTMLElement. Not framework API.
const spriteNodes = new Map();

// One-time setup, at entity creation.
const e = world.createEntity();
world.addComponent(e, 'Position', { x: 0, y: 0 });
spriteNodes.set(e, createElement('div', { class: 'entity' }));

// Consumer-owned commit phase, called once per frame from `render`.
function commitSprites(w) {
  for (const { entity, components } of w.query(['Position'])) {
    const node = spriteNodes.get(entity);
    if (node === undefined) continue; // in the world, not yet on screen
    const { x, y } = components.Position;
    node.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  }
}

// Drop the side-table entry when the entity dies, or the map keeps a detached
// node alive for the lifetime of the process.
function destroySprite(id) {
  const node = spriteNodes.get(id);
  if (node !== undefined) {
    dispose(node);       // stops effects in the subtree, then detaches it
    spriteNodes.delete(id);
  }
  world.destroyEntity(id); // also drops every component stored for `id`
}
```

`world.query(['Position'])` returns `[{ entity, components }]` for every entity carrying **all** the named components; that is the framework's only way to iterate entities. `world.getComponent(entity, 'Position')` reads a single component directly. `world.runSystems(dt)` is the only way to tick the world — there is no `world.update(dt)`, and no `world.commit(...)`, and no public `world.entities` collection: the `Set` of live IDs is private, and the public view of it is `world.entityCount` plus the results of `world.query([...])`.

`translate3d` is a compositor-friendly hint, not a framework guarantee. The framework writes whatever style properties you assign and never inspects them.

**Render-intent commit helpers are consumer-side, not framework API.** `src/framework/` contains no `commitRenderIntents` method, no render-intent queue, and no `RenderIntent` type. The framework supplies `createLoop` and `ECSWorld` and nothing more for this workload. `commitSprites` above is ordinary consumer code that the consumer passes to `createLoop` as its `render` callback. The paradigm is sound guidance; the implementation is yours.

## 5. Summary of Best Practices

| Action | Pattern | Owner | Reason |
|--------|---------|-------|--------|
| **Physics/Logic** | `world.runSystems(dt)` on a fixed step | Framework — `createLoop` + `ECSWorld` | Determinism & GC stability |
| **HUD/UI** | Signals + Effects | Framework — `createSignal`, `createEffect` | Reactive simplicity |
| **Entity Motion** | `translate3d` on nodes tracked in a consumer `Map<entityId, HTMLElement>` | Consumer | Layout thrashing avoidance |
| **Object Lifecycle** | Object Pooling | Consumer — no framework pool exists | Prevents heap fragmentation |
| **Render-intent commit** | Batched style writes inside `render` | Consumer — no framework commit helper exists | One write phase per frame |

---

## 6. Integration with TodoMVC Requirements

Even in a game project, the "Shell" (Play button, Scoreboard, Settings) must satisfy `docs/audit.md` using the standard `mini-framework` reactive patterns. This ensures the application remains accessible and maintainable while the "Core" simulation runs at maximum speed.
