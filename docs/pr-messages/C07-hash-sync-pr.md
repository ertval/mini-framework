are---
title: "feat(C): implement hash synchronization for TodoMVC filter"
---

# PR Implementation Report: C07
<!-- Filename: docs/pr-messages/C07-hash-sync-pr.md -->

## 🎯 Summary
Wired the URL hash as the single source of truth for TodoMVC filter state. The app now reads `location.hash` on page load to set the initial filter, and updates the filter signal on every `hashchange` event so back/forward browser navigation stays in sync with the visible list. Direct `setFilter` calls were removed from the footer filter links — state changes now flow exclusively through the router.

## 🛠️ Key Changes
- **src/todoapp/main.js**: Initialized `createRouterSignalSync` mapping `#/`, `#/active`, and `#/completed` to their respective filter values. `router.start()` is called before `mount()` so the correct filter is active before the first render.
- **src/todoapp/components/Footer.js**: Removed `handleFilterClick` and all `onClick` handlers from the filter links. Clicks now update the hash via the `href` attribute; the router handles the resulting `hashchange`.
- **tests/todoFilterRouting.test.js**: Updated `clickFilter` to simulate hash navigation (set `location.hash` + dispatch `hashchange`) and added router start/stop lifecycle per test, reflecting the new hash-driven flow.
- **tests/todoHashSync.test.js**: New test suite verifying initial hash dispatch on `router.start()` and `hashchange`-driven filter updates for all three filter values, including a full back/forward sequence.
- **.gitignore**: Added `.claude/` to prevent the Claude Code local settings directory from being picked up by Biome or tracked by git.

## 💡 Technical Decisions
- **Router as single source of truth**: Removing the `onClick` direct `setFilter` calls ensures filter state has exactly one update path — hash → router → signal. This eliminates the previous double-set on click and makes back/forward behavior consistent with link clicks.
- **`router.start()` before `mount()`**: Guarantees the filter signal holds the correct value before `App()` renders, preventing a flash where the list briefly shows the wrong filter on a non-`#/` initial URL.
- **`createRouterSignalSync` reuse**: Rather than writing a bespoke hash listener, the existing B04 utility is composed directly. The router's built-in fallback to `#/` also handles any unknown hashes gracefully without extra app-level code.

## 🧪 Verification Results

### Automated Tests
- [x] `bun test` passes — 134 tests, 0 failures.
- [x] `bun run lint` (Biome) passes — 30 files checked, no fixes applied.
- [x] All new logic covered: initial hash dispatch (3 cases), hashchange updates (3 cases + full sequence), updated C06 click tests all pass.

### Manual Audit (against `docs/audit.md`)
- [x] AQ16: Pass — clicking Active and Completed filter links changes the URL hash; back/forward navigation updates the filter state.

## 📦 Artifacts
- **Test Output**: `bun test` — 134 pass, 0 fail across 11 files.
- **Lint Output**: `bun run lint` — Biome checked 30 files, no errors.

---

### 🚀 Next Steps
Implement C08 (Clear Completed): reactive visibility for the `.clear-completed` button and removal of all completed todos from state.
