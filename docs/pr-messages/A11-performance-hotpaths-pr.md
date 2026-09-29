---
title: "feat(A): A11 close the performance and memory hot-paths — dispose-based teardown, O(1) row writes, batch wiring"
---

# PR Implementation Report: A11

<!-- Filename: docs/pr-messages/A11-performance-hotpaths-pr.md -->

## 🎯 Summary

The framework's reactivity engine had two hot-path defects and one latent one.
This ticket fixes all three and locks each with a test that fails if the fix
regresses.

1. **A removed DOM row stayed reachable forever.** `syncTodoList` detached stale
   rows with `node.remove()`, which unhooks a node from the tree but leaves
   every effect registered against it running — and `createSignal` holds
   subscribers in a strong `Set`. A deleted row was therefore kept alive, and
   *every later signal write still performed DOM work for the dead node*.
2. **Every update rewrote every row.** A single `toggleTodo` issued ~7 DOM
   writes per visible row, whether or not that row changed. Text nodes were
   destroyed and recreated on each pass.
3. **`batch()` was shipped but unused** for its entire life, so the
   microtask-coalescing path AQ24 asks about was never exercised by the app,
   and the flush **silently dropped every queued effect if one threw**.

Measured effect: after 15 deletions leaving 5 live rows, one later signal write
ran **20** effect invocations before and **5** after — the bound now tracks the
live rows instead of the deletion history.

> **On the historical figure.** The A11 commit (`e36d5d0`) records *"One
> `toggleTodo` at N=100 went from 803 DOM mutations to 6, and 1.70 ms to
> 0.33 ms."* **That probe was not committed and this repository cannot
> reproduce those two numbers.** They are carried as a record, not as a
> verified measurement. The verified figure is the fresh one in
> [`docs/evidence/AQ20-performance.md` §4a](../evidence/AQ20-performance.md):
> **703 → 6 DOM writes at N=100** and 304 → 4 `MutationRecord`s, reproduced by
> `docs/evidence/bench/bench-prefix-comparison.mjs`. Counts reproduce exactly
> across runs; millisecond figures vary up to 4× and are not quoted as claims.

## 🛠️ Key Changes

### Framework

- **`src/framework/dom.js`** — new `dispose(element)` (`:116`): iterative
  subtree walk that calls every registered stop function, deletes the
  per-element effect registry entry, and then detaches the node. Returns the
  node so callers can chain. Throws `TypeError` on a non-`Node`.
  `collectSubtreeNodes` (`:83`) is an explicit-stack DFS over `childNodes` so a
  `DocumentFragment` root and a deep tree both work.
- **`src/framework/store.js`** — `flushBatchQueue` (`:34`) now drains the whole
  queue, remembers the **first** error, and re-throws it once the queue is
  empty. Before, one throwing subscriber discarded every later commit and left
  the UI half-updated.
- **`src/framework/app.js`** — `createApp` now accepts **any `Node`** root, not
  only `Element` (`:60-62`, `:102`). The TodoMVC root is a
  `DocumentFragment`, which the old `instanceof Element` guard rejected —
  meaning the framework's only cleanup path could not be applied to the
  framework's own app. Teardown detaches via `parentNode.removeChild` rather
  than `ChildNode.remove()` (`:30-31`, `:45`) for the same class of reason.
- **`src/framework/index.js`** — `dispose` added to the public barrel; the
  barrel now equals the documented surface exactly.

### Application

- **`src/todoapp/components/MainSection.js`** — four equality guards, each
  comparing against the **live DOM** rather than a cached snapshot so rows stay
  self-healing:
  - `syncRowClass` (`:109`) — writes `class` only when it differs; removes the
    attribute entirely for an active row rather than leaving `class=""`, which
    keeps the markup closer to the reference examples.
  - `syncRowChecked` (`:131`) — writes the `checked` IDL property **and** the
    `checked` content attribute, tracked separately, because the DOM ignores
    attribute writes once the user has interacted with the checkbox.
  - `updateTodoItem` (`:162`) — writes `label.textContent` only when it
    differs, and still skips the `.edit` write while the row is the editing
    target (`:176`).
  - `syncTodoList` (`:197`) — **removed rows go through `dispose(node)`**
    (`:206`), not `node.remove()`.
- **`src/todoapp/store.js`** — `toggleAll` (`:174`) and `clearCompleted`
  (`:191`) now wrap their writes in `batch()`, so the todos signal updates
  synchronously while every dependent effect (list reconciliation, `#toggle-all`,
  the footer counter, both visibility styles) is notified **once**, in a single
  microtask commit.

### Tests

- **`tests/disposeLeak.test.js`** _(new)_: 15 tests in five `describe` groups —
  *bounded work per signal write* (4), *detached rows are inert* (3),
  *direct evidence the teardown route is `dispose`* (3), *bulk removal routes*
  (2), and *keyed reuse and ordering are unaffected* (3).
- **`tests/batchWiring.test.js`** _(new)_: 7 tests — `toggleAll` (2),
  `clearCompleted` (1), coalescing (1), and an **O(1) DOM-write regression
  lock** (3) asserting a `MutationObserver` on `.todo-list` sees a bounded
  number of records at N=20 and N=100 and that the count **does not scale with
  N**.
- **`tests/store.test.js`**: 5 new tests under `batch error isolation (A11)` —
  the queue drains past a throwing effect, the first error is reported when
  several throw, a healthy queue keeps working after an earlier throw, and a
  `dispose()` before the pending flush prevents the queued effect from running.
- **`tests/dom.test.js`**: 7 new tests under `dom.js dispose` (including a
  `DocumentFragment` root and the re-render/detached-generation case).
- **`tests/app.test.js`**: 3 new tests under `DocumentFragment roots (A11)`.
- **`docs/evidence/bench/`** *(new, 6 files)*: 5 probe scripts plus the shared
  `_harness.mjs` they import — the runnable source behind every number in
  `docs/evidence/`. Four of the five run under `bun run bench`;
  `bench-prefix-comparison.mjs` is invoked separately because it needs git
  history.

## 💡 Technical Decisions

- **`dispose` lives in the framework, not in the app.** The leak is a
  framework-level property: a signal holds its subscribers strongly, and an
  effect closure transitively captures the node it writes to. Any consumer
  removing a node faces it. Exporting it also means the reconciler's
  `dispose(node)` call is the same primitive `createApp().unmount()` uses, so
  there is one teardown path, not two.
- **`dispose` deletes the registry entry.** Stopping an effect is not enough —
  the `WeakMap` would still hold the stop closures. The entry is removed so a
  later `getElementEffects` returns `[]` and `dispose` is idempotent.
- **Iterative DFS, not recursion, and not `querySelectorAll('*')`.**
  `querySelectorAll` crashes on a detached tree under happy-dom, and recursion
  can overflow the stack on a deep one. An explicit stack handles both, and
  walking `childNodes` rather than `children` means text nodes and a
  `DocumentFragment` root are covered.
- **Equality guards compare against the DOM, not against a cache.** A cached
  snapshot drifts the moment anything else touches the row — an edit-mode
  transition, a test, a browser quirk. Reading the live attribute costs a
  property read and keeps each row self-healing. `syncRowClass`'s JSDoc states
  the reason at `src/todoapp/components/MainSection.js:100-105`.
- **`batch()` is used, not just present.** The ticket only asked for the
  optimisation. Wiring it into `toggleAll` and `clearCompleted` is what turns
  AQ24 from a latent capability into a shipped behaviour, and it is what makes
  a 100-row toggle-all cost one commit instead of one per row.
- **The `checked` IDL property and the `checked` attribute are written
  separately.** The DOM's dirty checkedness flag takes ownership of the property
  after a user click, and from then on an attribute write is ignored. A single
  attribute-based binding would silently stop tracking the store after the
  first real interaction.
- **`flushBatchQueue` re-throws rather than swallowing.** Two options were
  available: log and continue, or drain and re-throw. Draining first is the
  only one that leaves the UI consistent; re-throwing keeps the error visible to
  the caller. Covered by *runs every queued effect even when one of them
  throws* and *reports the first error when several effects throw*.
- **The O(1)-write assertion is a bound, not an exact count.** `batchWiring`
  asserts `< 25` records at N=20 and N=100, and `atN100 <= atN20 + 10`. A
  strict equality would break on any future legitimate addition to the row
  template; what must not change is the *scaling*.

## 🧪 Verification Results

### Automated Tests

- [x] `bun run test` passes — **351 tests across 25 files, 0 failing**.
- [x] `bun run lint` (Biome) passes — `Checked 55 files … No fixes applied`.
- [x] `bun run build` passes.
- [x] **22 new tests in the two A11-specific files** — `tests/disposeLeak.test.js`
      (15) and `tests/batchWiring.test.js` (7) — plus **15 added to existing
      suites** (`store.test.js` 5, `dom.test.js` 7, `app.test.js` 3). 37 total.

### Effect-run bound (`tests/disposeLeak.test.js`)

All 15 `it(...)` titles, verbatim, grouped as in the file.

| Group | Test title | Result |
|---|---|---:|
| bounded work per signal write | *a single write touches at most the live rows when nothing was removed* | ✅ |
| bounded work per signal write | *a single write does NOT run bindings from rows deleted earlier* | ✅ |
| bounded work per signal write | *a single write after 15 deletions is bounded by the 5 survivors* | ✅ |
| bounded work per signal write | *the run count tracks live rows instead of growing with prior removals* | ✅ |
| detached rows are inert | *does not mutate a removed row when a later signal write lands* | ✅ |
| detached rows are inert | *does not mutate a row deleted while it was in .editing mode* | ✅ |
| detached rows are inert | *leaves the .edit input of a deleted editing row unresponsive* | ✅ |
| bulk removal routes | *clearCompleted tears down every removed row* | ✅ |
| bulk removal routes | *the .destroy button tears down the row it removes* | ✅ |
| direct evidence the teardown route is dispose | *stale-row removal does not go through ChildNode.remove()* | ✅ |
| direct evidence the teardown route is dispose | *drops the effect registry for a removed row* | ✅ |
| direct evidence the teardown route is dispose | *leaves live rows fully reactive and keeps their bindings registered* | ✅ |
| keyed reuse and ordering are unaffected | *reuses the same node for a surviving todo across many writes* | ✅ |
| keyed reuse and ordering are unaffected | *keeps rows in store order after mixed adds and deletions* | ✅ |
| keyed reuse and ordering are unaffected | *re-add of a new id creates a fresh row without reviving a dead one* | ✅ |

### O(1) DOM writes (`tests/batchWiring.test.js`)

All 7 `it(...)` titles, verbatim.

| Group | Test title | Result |
|---|---|---:|
| toggleAll | *completes every todo and commits in a microtask* | ✅ |
| toggleAll | *unchecks every todo again* | ✅ |
| clearCompleted | *removes only the completed todos and commits in a microtask* | ✅ |
| coalescing | *exercises the batch path: two batched actions commit in a single flush* | ✅ |
| single toggle stays O(1) in DOM writes (T6 regression lock) | *mutates a bounded number of nodes at N=20* | ✅ |
| single toggle stays O(1) in DOM writes (T6 regression lock) | *mutates a bounded number of nodes at N=100* | ✅ |
| single toggle stays O(1) in DOM writes (T6 regression lock) | *does not scale with N* | ✅ |

### Batch error isolation (`tests/store.test.js`)

All 5 `it(...)` titles, verbatim.

| Test title | Result |
|---|---:|
| *runs every queued effect even when one of them throws* | ✅ |
| *reports the first error when several effects throw* | ✅ |
| *keeps a healthy queue working after an earlier batch threw* | ✅ |
| *dispose() before the pending batch flush prevents the queued effect from running* | ✅ |
| *the same effect does run when it was not disposed before the flush* | ✅ |

### Recorded measurements (see the boxed note above)

| Measurement | Status |
|---|---|
| N=100: 803 → 6 DOM mutations; 1.70 → 0.33 ms | **Historical record from `e36d5d0`. Not reproducible here** — the probe was not committed. |
| N=100: 703 → 6 DOM writes; 304 → 4 `MutationRecord`s | **Verified**, fresh, reproducible via `bench-prefix-comparison.mjs` |
| 10 DOM writes per `toggleTodo` at N = 10, 50, 100, 500, 1000 | **Verified**, flat on every run, and asserted by the script itself |
| Effect runs after 15 deletions: 20 → 5 | **Verified** (`6b902ba` commit record, reproduced by `tests/disposeLeak.test.js`) |
| Any millisecond figure | **Not claimed.** `docs/evidence/AQ20-performance.md:130-136` records up to 4× run-to-run variance. |

### Manual Audit (against `docs/audit.md`)

| Audit ID | Question | Verdict | Proof |
|---|---|---|---|
| AQ20 | *"+Is the performance similar both in the student todoMVC and other examples?"* ([audit.md:55](../audit.md)) | ✅ (measurable part) | [`docs/evidence/AQ20-performance.md`](../evidence/AQ20-performance.md) + `bench-list-delta.mjs`, `bench-prefix-comparison.mjs` |
| AQ23 | *"+Does the project run quickly and effectively?"* ([audit.md:61](../audit.md)) | ✅ | [`docs/evidence/AQ23-runtime.md`](../evidence/AQ23-runtime.md) + `bench-boot.mjs`, `bench-leak.mjs` |
| AQ24 | *"+Is the code using asynchronicity to increase performance?"* ([audit.md:63](../audit.md)) | ✅ | [`docs/evidence/AQ24-asynchronicity.md`](../evidence/AQ24-asynchronicity.md) + `bench-batch.mjs`; `tests/batchWiring.test.js` |
| AQ19 | Good practices | ✅ | Zero runtime deps, Biome clean, every fix carries a failing-without-it test |

## 📦 Artifacts

- **Teardown primitive**: [`src/framework/dom.js:116`](../../src/framework/dom.js) — `dispose`
- **Reconciler**: [`src/todoapp/components/MainSection.js:197`](../../src/todoapp/components/MainSection.js) — `syncTodoList`
- **Batch flush**: [`src/framework/store.js:34`](../../src/framework/store.js)
- **Leak tests**: [`tests/disposeLeak.test.js`](../../tests/disposeLeak.test.js)
- **Batching tests**: [`tests/batchWiring.test.js`](../../tests/batchWiring.test.js)
- **Benchmarks**: [`docs/evidence/bench/`](../../docs/evidence/bench/) — run with `bun run bench`
- **Evidence**: [`docs/evidence/AQ20-performance.md`](../evidence/AQ20-performance.md), [`AQ23-runtime.md`](../evidence/AQ23-runtime.md), [`AQ24-asynchronicity.md`](../evidence/AQ24-asynchronicity.md)
- **Findings narrative**: [`docs/RETROSPECTIVE.md` §3.2, §3.4](../RETROSPECTIVE.md)

---

### Known Limitations

- **The update is O(1) in mutations but O(n) in comparisons.** The reconciler
  walks every visible row to decide it needs no change. `AQ20-performance.md`
  records the `ms` column growing roughly linearly from N=10 to N=1000 even
  though the write count is flat. A windowed list is the next step and is not
  built.
- **No virtualisation.** At N = 10 000 a single toggle still scans 10 000 rows.
- **No paint time and no FPS.** happy-dom has no rasteriser, style engine or
  compositor. Every millisecond figure in this repository is JavaScript
  execution only. Actual `first-contentful-paint` is unmeasured here, and
  `docs/bomberman/bomberman-bonus-gate.md` already records that no FPS
  verification exists.
- **No side-by-side against the React, Vue or Svelte TodoMVC builds.** AQ20 asks
  for a comparison; producing one would mean building and measuring the other
  examples. Not done. `docs/evidence/README.md:58-62` says so.
- **The "803 mutations" figure in commit `e36d5d0` is not reproducible.** The
  probe was ad hoc and uncommitted. Anyone quoting it as a current measurement
  is wrong; this PR quotes the 703 figure that a committed script does
  reproduce, and labels the 803 as a record.
- **`dispose` on a subtree that a third party still holds a reference to will
  surprise it.** That is the point of the API, but it means `dispose` and
  "keep this node and reuse it" are mutually exclusive.
- **`batch()` inside a batch still schedules exactly one flush.** Nested depth
  is counted (`src/framework/store.js:71-77`) and tested, but there is no
  partial-flush or nested-commit mode.

### 🚀 Next Steps

- **D14** (Bonus Gate) — publish the measurements produced here. Done in
  `8e82407`; `docs/evidence/` is the artifact set.
- **A11 follow-up was completed** in `6b902ba` (`dispose` in `syncTodoList`).
  The next measurable step is a windowed list, which is not currently a ticket.
- **C14** — a cross-flow suite should also assert the O(1) bound across a
  filter switch and a clear-completed, not only a single toggle.
