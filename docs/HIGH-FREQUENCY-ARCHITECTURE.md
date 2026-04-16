# High-Frequency Application Architecture — mini-framework

> Date: 2026-04-16
> Scope note: This document is optional downstream guidance. Primary acceptance remains `docs/requirements.md`, `docs/audit.md`, and TodoMVC compliance.

## 1. Objective

This guide describes how to use the framework for high-frequency workloads such as games, simulations, and real-time dashboards while preserving deterministic behavior and smooth rendering.

## 2. Architecture Pattern

Use two distinct phases:

1. Fixed-step simulation (`fixedUpdate`) for deterministic state transitions.
2. Render commit (`render`) for batched DOM writes.

Keep low-frequency UI (menus, HUD, controls) reactive through signals, and keep high-frequency entity motion in a direct DOM commit path.

## 3. Core Loop Example

```javascript
import { createLoop } from '../framework/ecs.js';

createLoop({
  fps: 60,
  fixedUpdate: (dt) => {
    inputSystem.update(dt);
    simulationSystem.update(dt);
    collisionSystem.update(dt);
  },
  render: (extrapolation) => {
    commitSystem.render(extrapolation);
  }
}).start();
```

## 4. Render Intent Strategy

Avoid writing styles directly during simulation. Instead:

1. Collect render intents during `fixedUpdate`.
2. Apply batched style updates once per animation frame.

```javascript
node.style.transform = `translate(${x}px, ${y}px)`;
node.style.opacity = visible ? 1 : 0;
```

## 5. Performance Practices

- Reuse DOM nodes and object pools for transient entities.
- Minimize allocations in hot loops.
- Separate read and write phases to reduce layout thrashing.
- Prefer transform/opacity updates for frequent movement.
- Use async/event batching for bursts of updates.

## 6. Integration Boundary

Recommended split:

- Signals + effects: shell UI, counters, status indicators.
- ECS/fixed loop + direct commit: high-frequency entity updates.

This keeps the framework suitable for both TodoMVC-style apps and high-frequency interactive workloads.
