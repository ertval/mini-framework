---
title: "feat(B): Application EventBus"
---

# PR Implementation Report: B01

## 🎯 Summary
Implemented the framework-level `EventBus` singleton as a lightweight pub/sub utility, enabling app code to coordinate behavior through emitted events rather than direct coupling.

## 🛠️ Key Changes
- **src/framework/events.js**: Added `EventBus` singleton backed by `Map<string, Set<Function>>`. Implemented `on(event, fn)`, `off(event, fn)` (safe no-op when missing), and `emit(event, data)`.
- **tests/events.test.js**: Added unit tests covering no-op emit, payload delivery, and subscription basics.

## 💡 Technical Decisions
- **`Map<string, Set>`**: \(O(1)\) bucket lookup by event name and deduped handler registration via `Set`.
- **No-op `off`**: `off(event, fn)` does nothing if the event bucket or handler is missing, supporting safe unsubscribe patterns.
- **Module singleton**: Exporting a single `EventBus` instance ensures all imports share the same subscriptions.

## 🧪 Verification Results
### Manual checks (quick sanity)
- [x] Subscribing twice with the same handler does not create duplicate calls (via `Set` semantics).
- [x] Calling `off()` for an unknown event does not throw.
- [x] Calling `emit()` for an unknown event does not throw.
- [x] Calling `emit(event, data)` invokes each handler with `data`.

### Automated checks
- [ ] `bun install` (if needed in fresh env)
- [x] `bun test` passes
- [x] `bun run lint` (Biome) passes



## 📦 Artifacts
N/A

---

### 🚀 Next Steps
- B02: Implement declarative `on*` DOM binding in `createElement` (RQ5, RQ13)
- B07: Expand EventBus tests (dedupe + off removes handler)
