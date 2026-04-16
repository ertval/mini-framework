# BOMBERMAN ARCHITECTURE — mini-framework

> **Date:** 2026-04-16
> **Project:** Ms. Ghostman / Bomberman
> **Scope note:** This document is downstream consumer guidance. The primary scope of this repository remains `docs/requirements.md`, `docs/audit.md`, and TodoMVC compliance.

## 1. Core Architecture Pattern

To hit the strict **60 FPS** requirement using ONLY DOM nodes (no Canvas, no WebGL), the game relies on an **Entity Component System (ECS)** with a fully decoupled **Fixed-Step Simulation Loop** and a **Render Phase**. 

The UI layer (menus, HUD) utilizes the `mini-framework`'s signal-based `dom.js` and `store.js` reactivity. The game simulation *bypasses* the reactive tree entirely for high-frequency object updates.

## 2. ECS Concepts

1. **Entity**: A simple integer ID (e.g., `104`). It has no logic or data of its own.
2. **Component**: Raw data arrays corresponding to an entity. (e.g. `Position`, `Velocity`, `Sprite`, `FuseTimer`).
3. **System**: Functions that iterate over all entities matching a specific Component signature (e.g., `MovementSystem` calculates positions by iterating over `Position` and `Velocity`).
4. **World**: The container and orchestrator unifying Entities and Systems.

## 3. Game Loop & Separation of Concerns

We employ a "Game Loop" pattern standard to modern physics engines:

```javascript
import { createLoop } from '../framework/ecs.js';

createLoop({
  fps: 60,
  
  // 1. FIXED UPDATE (Simulation)
  // Runs at exactly 1000/60 ms. Mutates game state. Completely independent of frame-rate.
  fixedUpdate: (dt) => {
    NetworkSystem.update(dt);
    InputSystem.update(dt);
    GhostPathingSystem.update(dt);
    PhysicsSystem.update(dt);
    BombSystem.update(dt);
  },

  // 2. RENDER (Batched DOM Write)
  // Runs on browser `requestAnimationFrame`. Applies direct DOM manipulations using `RenderIntents`.
  render: (extrapolation) => { // extrapolation (0..1) smooths out movement between frames
     DOMCommitSystem.render(extrapolation);
  }
}).start();
```

## 4. Render Intents & Performance

Updating DOM elements directly inside the `fixedUpdate` simulation causes **Layout Thrashing**. In a Svelte-like setup, triggering atomic signal setters 600 times a second (e.g. 10 ghosts * x/y coords * 60fps) floods the task queue.

Instead, the framework follows the **Render Intent** paradigm:

1. Game grid nodes are pre-instantiated. They are stored in an Object Pool to prevent Garbage Collector (GC) drops.
2. The `DOMCommitSystem` maintains direct references (`HTMLElements`) to the active sprites.
3. Once per Frame (`render` phase), it writes batched CSS transforms:
   ```javascript
   node.style.transform = `translate(${x}px, ${y}px)`;
   node.style.opacity = isInvincible ? 0.5 : 1;
   ```

## 5. Network Sync (Multiplayer)

* **Architecture**: Server-Authoritative with Client Side Prediction.
* **WebSockets**: The `NetworkSystem` reads packets from a queue filled asynchronously by `ws.onmessage`.
* **State Sync**: Uses snapshot interpolation. When a server message dictates an explosion or a ghost kill, the local ECS resolves it in the next `fixedUpdate` frame, pushing `EventBus` markers to update the Reactive HUD (e.g., deducting lives dynamically via Signal updates).
