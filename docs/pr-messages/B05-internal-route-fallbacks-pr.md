---
title: "feat(B): internal route fallbacks + normalization (B05)"
---

# PR Implementation Report: B05

## 🎯 Summary

Updated the hash router to be resilient to invalid/variant hashes by **normalizing trailing slashes** (e.g. `#/active/` → `#/active`) and **redirecting unknown hashes to the default route** (`#/`) when a `"/"` handler exists. This completes ticket **B05** and strengthens **RQ3** (routing system) by making route handling deterministic for TodoMVC-style navigation.

## 🛠️ Key Changes

- **`src/framework/router.js`**: Canonicalize hash paths (ensure leading `/`, trim trailing `/` except for `/`) and update `location.hash` to the canonical form.
- **`src/framework/router.js`**: Add internal fallback behavior: when a hash does not match any configured route, redirect to `#/` if a `"/"` handler is registered.
- **`tests/router.test.js`**: Added unit coverage for trailing-slash normalization and unknown-hash fallback; updated signal-sync expectation to reflect default fallback behavior.

## 💡 Technical Decisions

- **Normalize at the router boundary**: Centralizing normalization in `createRouter` keeps downstream utilities (like `createRouterSignalSync`) small and ensures all router consumers benefit from consistent behavior.
- **Fallback only when a default handler exists**: Redirecting unknown hashes to `#/` is only performed when `routes["/"]` is a function, avoiding surprises for routers that intentionally omit a default route.

## 🧪 Verification Results

### Automated Tests

- [x] `bun test` passes (including new tests for this feature).
- [x] `bun run lint` (Biome) passes.
- [x] Coverage for new logic is ≥ 100% (new branches are exercised in `tests/router.test.js`).

### Manual Audit (against `docs/audit.md`)

- [x] **AQ1 / RQ12**: No prohibited frameworks; no runtime dependencies added.
- [ ] **AQ16**: Not applicable to this ticket alone (TodoMVC filter integration lands in later TodoMVC routing tickets).

---

### 🚀 Next Steps

- **B06**: Expand router unit tests for additional normalization edge cases and any future `navigate()` behavior (PRD RTR-3).
