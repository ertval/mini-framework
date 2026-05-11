---
title: "feat(B): router signal sync utility (B04)"
---

# PR Implementation Report: B04

## 🎯 Summary

Added `createRouterSignalSync` — a small utility that keeps a state signal in sync with the current hash route by mapping route paths to signal values. This improves URL ↔ state ergonomics for TodoMVC-style filters while keeping `createRouter` as the core primitive. Covers **RQ3** (routing) and **RQ4** (state).

## 🛠️ Key Changes

- **`src/framework/router.js`**: Added `createRouterSignalSync({ set, map })`, implemented as a thin wrapper over `createRouter`.
- **`src/framework/index.js`**: Re-exported `createRouterSignalSync` from the framework barrel.
- **`tests/router.test.js`**: Added unit tests covering initial dispatch, subsequent `hashchange` updates, and input validation.

## 💡 Technical Decisions

- **Keep `createRouter` as the primitive**: `createRouterSignalSync` delegates routing behavior to `createRouter` so hash parsing and dispatch stay centralized and testable.
- **Validate `map` as a plain object**: Enforces a predictable `{ path: value }` mapping and rejects array/prototype edge cases.

## 🧪 Verification Results

### Automated Tests

- [x] `bun test` passes (includes new B04 tests).
- [x] `bun run lint` (Biome) passes.
- [x] Coverage for new logic is ≥ 100% (new helper logic is fully exercised by the added unit tests).

### Manual Audit (against `docs/audit.md`)

- [x] **AQ1**: No prohibited frameworks / no runtime dependencies added.
- [ ] **AQ16**: Not applicable to this ticket alone (TodoMVC URL integration is covered by later TodoMVC routing tickets).

## 📦 Artifacts

- **Test command**: `bun test`
- **Lint command**: `bun run lint`

---

### 🚀 Next Steps

- **B05**: Add unknown-hash fallback and trailing-slash normalization.
- **C07**: Use this utility for TodoMVC filter hash ↔ `filter` signal synchronization.

