---
title: "feat(B): Declarative Event Binding (createElement on*)"
---

# PR Implementation Report: B02

## 🎯 Summary
Implemented declarative DOM event binding in `createElement`: any `on*` attribute whose value is a function is wired with `addEventListener` on the created element, using a normalized lowercase event type derived from the prop name. Non-function `on*` values are ignored so the app does not rely on inline HTML event attributes, which supports RQ5 (event handling) and RQ13 (handling differs from ad hoc `addEventListener` / inline patterns in application code).

## 🛠️ Key Changes
- **src/framework/dom.js**: Added `eventTypeFromOnProperty` helper; `createElement` now branches `on*` props to `addEventListener` before other attributes. Extracted `setNonEventAttribute` for `className`, `style` objects, and generic `setAttribute`.
- **tests/dom.test.js**: Extended coverage for camelCase → DOM type mapping (`onKeyDown`, `onDblClick`), native `Event` delivery, absence of inline `onclick` attributes for function handlers, and ignoring string `onClick` values.

## 💡 Technical Decisions
- **Framework-owned wiring**: Application code passes `{ onClick: fn }` to `createElement`; the framework calls `addEventListener`, satisfying the coursework intent that apps avoid calling `addEventListener` directly (see `AGENTS.md` Event Handling).
- **Ignore non-function `on*`**: Skipping string and other non-callable `on*` values avoids reflecting handlers as inline attributes and reduces accidental XSS-style patterns.

## 🧪 Verification Results

### Automated Tests
- [x] `bun test` passes (including new tests for this feature).
- [x] `bun run lint` (Biome) passes.
- [x] New binding behavior is covered by unit tests (B07 can deepen further).

### Manual Audit (against `docs/audit.md`)
- [ ] AQ6–AQ18: Not applicable to this ticket (TodoMVC flows land in later tickets).
- [x] AQ1 / RQ12: No new runtime dependencies; no prohibited frameworks.

## 📦 Artifacts
- **Test / lint**: Run locally: `bun test`, `bun run lint` (pass).

---

### 🚀 Next Steps
- **B03**: Hash router (`createRouter` core).
- **B07**: Broader events suite (listener removal, context, and binding edge cases).
