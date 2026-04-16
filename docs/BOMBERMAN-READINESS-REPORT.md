# Bomberman Readiness Report for mini-framework

Date: 2026-04-16

## 1. Scope

This document defines how the mini-framework project can be optimized for downstream Bomberman workloads while keeping this repository focused on:

- docs/requirements.md
- docs/audit.md
- TodoMVC compliance

Bomberman implementation is treated as a consumer project of this framework, not as a primary repository deliverable.

## 2. Executive Summary

The correct strategy is:

1. Keep mini-framework requirements/audit and TodoMVC as the main acceptance gate.
2. Keep framework architecture performance-aware so it can support Bomberman-like workloads downstream.
3. Keep Bomberman documentation in this repository as optional optimization guidance, not as mandatory implementation scope.

## 3. Framework Optimization Targets

The framework should expose capabilities that are valuable for both TodoMVC and game consumers:

- Direct DOM updates through createElement
- Fine-grained reactivity through signals/effects
- Hash router for stateful UI flows
- EventBus for app-level pub/sub
- Optional ECS helpers for fixed-step workloads

## 4. Recommended Structure Guidance

Repository primary structure:

```text
mini-framework/
├── src/
│   ├── framework/
│   │   ├── dom.js
│   │   ├── component.js
│   │   ├── store.js
│   │   ├── router.js
│   │   ├── events.js
│   │   ├── ecs.js
│   │   └── index.js
│   └── todoapp/
├── tests/
└── docs/
```

Downstream Bomberman project structure can be documented separately and consume framework APIs from src/framework.

## 5. Performance Guidance for Downstream Game Consumers

1. Separate simulation and render phases
- fixedUpdate for deterministic game rules
- render for batched DOM writes

2. Use render-intent batching
- generate render intents during simulation
- apply transform/opacity writes in one commit phase

3. Reduce hot-path allocations
- pool entities/nodes when possible
- avoid per-frame temporary object churn

4. Keep reactive UI and entity rendering separate
- use signals for menus/HUD and low-frequency UI
- use direct DOM commit for high-frequency entity motion

## 6. Networking Guidance

For downstream Bomberman multiplayer:

- Use WebSockets for lobby/chat/game events
- Queue incoming packets and process at simulation boundaries
- Define protocol versioning and reconnect behavior

## 7. Repository Documentation Policy

In this repository:

- mandatory docs explain framework and TodoMVC audit compliance
- Bomberman docs are non-blocking optimization notes
- no doc should imply Bomberman implementation is required to pass mini-framework audit

## 8. Conclusion

mini-framework can be optimized for Bomberman workloads without changing repository scope.

The repo remains requirements/audit/TodoMVC-first. ECS and performance guidance stay available as optional extension guidance for downstream consumers.
