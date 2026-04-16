# High-Frequency Application Architecture — mini-framework

> Date: 2026-04-16
> Scope: Guidelines for games, simulations, and real-time interactive apps.

## 1. Objective

To support workloads that require consistent 60+ FPS while managing thousands of state updates per second. While `mini-framework` is built on fine-grained reactivity (Signals), high-frequency entity motion requires a specialized "Commit" pattern to bypass the overhead of reactive dependency tracking for every pixel move.

## 2. The Game Loop Pattern (Fixed Timestep)

For games and simulations, never use `createEffect` to drive high-frequency motion. Instead, use a decoupled loop:

1.  **Simulation (`fixedUpdate`)**: Runs at a fixed interval (e.g., 60Hz). Ideal for physics and collision.
2.  **Interpolation/Extrapolation**: Used to smooth movement between fixed updates.
3.  **Render Commit (`render`)**: Runs on `requestAnimationFrame`. Performs surgical, batched DOM writes.

```javascript
import { createLoop } from '../framework/ecs.js';

createLoop({
  fixedUpdate: (dt) => {
    // ❌ WRONG: setTodos([...newTodos]) -> GC pressure from allocations
    // ✅ RIGHT: world.entities.forEach(e => e.x += e.vx * dt) -> In-place mutation
    world.update(dt);
  },
  render: (extrapolation) => { 
    // Surgical batch update: No signals used here for hot-paths
    world.commit(extrapolation); 
  }
}).start();
```

## 3. Immutability vs. Performance

In traditional UI development, immutability helps with change detection and debugging. In **high-frequency loops**, it is often the enemy of performance due to:
- **GC Pressure**: Frequent allocations (new objects/arrays) trigger Garbage Collection pauses.
- **CPU Overhead**: Cloning large state trees every 16ms is wasteful.

**Guideline**: 
- Use **Signals & Immutability** for UI components (HUD, Menus, Counters).
- Use **Mutable State & Object Pools** for Game Entities (Players, Projectiles, Particles).

## 4. Render Intent Optimization

For movement, avoid updating the DOM through Signal subscriptions. Instead, obtain a direct reference to the node and mutate CSS properties directly:

```javascript
// During entity creation (one-time setup)
const sprite = createElement('div', { class: 'entity' });
entity.ref = sprite; 

// During render commit (hot loop)
entity.ref.style.transform = `translate3d(${entity.x}px, ${entity.y}px, 0)`;
```

## 5. Summary of Best Practices

| Action | Pattern | Reason |
|--------|---------|--------|
| **Physics/Logic** | Fixed-step mutation | Determinism & GC stability |
| **HUD/UI** | Signals + Effects | Reactive simplicity |
| **Entity Motion** | `translate3d` + direct Ref | Layout thrashing avoidance |
| **Object Lifecycle** | Object Pooling | Prevents heap fragmentation |

---

## 6. Integration with TodoMVC Requirements

Even in a game project, the "Shell" (Play button, Scoreboard, Settings) must satisfy `docs/audit.md` using the standard `mini-framework` reactive patterns. This ensures the application remains accessible and maintainable while the "Core" simulation runs at maximum speed.
