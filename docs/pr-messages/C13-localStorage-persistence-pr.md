---
title: "feat(C): C13 localStorage persistence provider — validated hydration before mount, batched writes after"
---

# PR Implementation Report: C13

<!-- Filename: docs/pr-messages/C13-localStorage-persistence-pr.md -->

## 🎯 Summary

Optional `localStorage` persistence for the TodoMVC store, in
`src/todoapp/persist.js`. Two phases matching the app's boot order:
`hydrate()` runs **before** mount so the first render already shows the restored
todos, and `start()` runs **after** mount and writes a snapshot on every change.

Persistence is **best-effort in both directions**. Every read failure mode —
missing key, unreadable storage, corrupt JSON, wrong shape, version mismatch,
absent `localStorage` — collapses to `hydrate()` returning `false` and leaving
the store **completely untouched**, so a corrupt entry can never wipe the
running session. Every write failure — `QuotaExceededError`, `SecurityError`,
no storage at all — costs the user their saved list, never the app.

25 tests across four describe blocks, including two that drive the real
`src/todoapp/main.js` boot order.

## 🛠️ Key Changes

- **`src/todoapp/persist.js`** _(new, 226 lines)_:
  - `PERSIST_KEY = 'mini-framework/todos'` (`:11`) and `PERSIST_VERSION = 1`
    (`:22`).
  - `resolveStorage()` (`:37`) — reads `globalThis.localStorage` inside a
    `try`/`catch`, because browsers throw `SecurityError` on the **property
    access** inside a sandboxed iframe or with cookies blocked. Resolved per
    call, not once at construction, so a runtime that gains storage later still
    persists.
  - `isValidTodo(todo)` (`:56`) and `isValidSnapshot(snapshot, version)` (`:75`)
    — a todo is `{ id: number \| string, text: string, completed: boolean }`;
    anything else is corruption. A partially trusted snapshot would push rows
    whose fields are `undefined` into the list, which the DOM bindings cannot
    render.
  - `readSnapshot(storage, key, version)` (`:99`) — missing key, unreadable
    storage, corrupt JSON, wrong shape and version mismatch all return `null`.
  - `createTodoPersistence({ key, version })` (`:138`) → `{ hydrate, start, dispose }`.
    - `writeTodos()` (`:151`) — `setItem` inside `try`/`catch`.
    - `hydrate()` (`:174`) — writes the validated array via `batch()` (`:187`).
    - `start()` (`:207`) — calls `dispose()` first, so restarting can never leak
      a duplicate writer; subscribes with `createEffect(() => batch(writeTodos))`.
    - `dispose()` (`:220`) — idempotent.
- **`src/todoapp/main.js`** — three lines plus a comment: `createTodoPersistence()`
  (`:28`), `persistence.hydrate()` (`:33`) **before** `createApp` (`:39`),
  `persistence.start()` (`:43`) **after** it.
- **`tests/todoPersistence.test.js`** _(new)_: 25 tests in four blocks —
  `hydrate` (12), `write path` (7), `lifecycle` (4), `main.js boot integration` (2).
- **`docs/ticket-tracker.md`**: C13 flipped ⬜ → ✅.

## 💡 Technical Decisions

- **The order in `main.js` is the feature.** Hydrating after mount would paint
  an empty `.todo-list` for one frame and then fill it in, which reads as a
  flash of lost data on **every reload**. `persistence.hydrate()` therefore sits
  between the router's `start()` (`:26`) and `createApp` (`:39`). The comment at
  `src/todoapp/main.js:30-32` states this, and the test *hydrates before mount so
  the first render already lists the restored todos* asserts it by mounting and
  checking the DOM in the same tick — no `await`, no flush.
- **`start()` runs after mount on purpose.** Starting it before mount would make
  the very first snapshot the *hydrated* state rather than a change, and it
  would serialise once for a no-op. After mount, the writer only ever observes
  changes the user makes.
- **The write is wrapped in `batch()`.** `createEffect(() => batch(writeTodos))`
  means a multi-write commit — `toggleAll`, `clearCompleted`, an edit that
  deletes — costs **one** `setItem` rather than one per signal write. Tested by
  *coalesces a multi-write commit through batch into one setItem call*, which
  performs two `setTodos` inside one `batch` and asserts a single call.
- **Schema validation, not just JSON parseability.** A snapshot that parses but
  has the wrong shape is the more dangerous case, because it fails *later*, in
  the DOM, with `undefined` in a text node. Nine rejection tests cover: `todos`
  not an array, a missing `completed`, a non-boolean `completed`, a non-string
  `text`, an invalid `id`, a non-object envelope, a version mismatch, and a
  corrupt payload.
- **A version envelope invalidates old snapshots rather than guessing.**
  `PERSIST_VERSION` is written next to every snapshot; bumping it makes
  `hydrate()` report failure and leave the store alone, instead of attempting a
  best-guess migration. Tested by *returns false and leaves the store untouched
  on a version mismatch*.
- **Failure is silent by design and observable by return value.** `hydrate()`
  returns `false` rather than throwing, so a corrupt entry cannot take the app
  down at boot. `resolveStorage()` guards the *property access*, not just the
  call — a detail worth stating because the access is what throws in a
  sandboxed iframe.
- **`start()` calls `dispose()` first.** Restarting the writer without stopping
  the previous one would leave two effects subscribed, doubling every write.
  Tested by *restarting does not leave two writers attached*.
- **The ticket says "saves todos to `localStorage` on change and hydration on
  app boot"** — both delivered. The ticket does not specify a key, a version, a
  schema or a failure policy; the key is namespaced (`mini-framework/todos`) so
  it cannot collide with anything else on the origin, and the version + schema
  are additions. They are the minimum needed to make a later migration possible
  at all.

## 🧪 Verification Results

### Automated Tests

- [x] `bun run test` passes — **351 tests across 25 files, 0 failing**.
- [x] `bun run lint` (Biome) passes — `Checked 55 files … No fixes applied`.
- [x] `bun run build` passes.
- [x] 25 new tests, 4 describe blocks.

### Hydration table (12) — `describe('todoapp/persist.js hydrate (C13)')`

All 12 `it(...)` titles, verbatim.

| Test title | Result |
|---|---:|
| *round trips todos through storage and restores them with a fresh hydrate* | ✅ |
| *round trips an emptied list so a cleared session stays cleared* | ✅ |
| *returns false and leaves the store untouched when the key is absent* | ✅ |
| *returns false without throwing for corrupt JSON* | ✅ |
| *returns false and leaves the store untouched on a version mismatch* | ✅ |
| *returns false when todos is not an array* | ✅ |
| *returns false when a todo entry is missing completed* | ✅ |
| *returns false when a todo entry has a non-boolean completed* | ✅ |
| *returns false when a todo entry has a non-string text or invalid id* | ✅ |
| *returns false when the snapshot is not an object envelope* | ✅ |
| *returns false without throwing when localStorage is unavailable* | ✅ |
| *hydrates from a custom key without touching the default one* | ✅ |

### Write path (7) — `describe('todoapp/persist.js write path (C13)')`

All 7 `it(...)` titles, verbatim.

| Test title | Result |
|---|---:|
| *writes one versioned snapshot when started* | ✅ |
| *persists a single store change with exactly one setItem call* | ✅ |
| *coalesces a multi-write commit through batch into one setItem call* | ✅ |
| *does not write while no writer is started* | ✅ |
| *contains a QuotaExceededError without taking the app down* | ✅ |
| *contains a throwing getItem and reports hydrate failure* | ✅ |
| *does not throw when localStorage is unavailable* | ✅ |

### Lifecycle (4) — `describe('todoapp/persist.js lifecycle (C13)')`

All 4 `it(...)` titles, verbatim.

| Test title | Result |
|---|---:|
| *dispose stops further writes* | ✅ |
| *the stop function returned by start also halts writes* | ✅ |
| *is safe to dispose without ever starting* | ✅ |
| *restarting does not leave two writers attached* | ✅ |

### Boot integration against the real `main.js` (2) — `describe('todoapp/main.js boot integration (C13)')`

All 2 `it(...)` titles, verbatim.

| Test title | Result |
|---|---:|
| *hydrates before mount so the first render already lists the restored todos* | ✅ |
| *boots an empty first render when there is no snapshot, then persists changes* | ✅ |

### Manual Audit (against `docs/audit.md`)

| Audit ID | Question | Verdict | Proof |
|---|---|---|---|
| AQ25 | *"+Do you think this project is well done in general?"* ([audit.md:65](../audit.md)) | ✅ (contributes) | Persistence is optional, best-effort, and fully schema-validated. Facts in [`docs/RETROSPECTIVE.md`](../RETROSPECTIVE.md) §1 and §7. |
| AQ19 | Good practices | ✅ | Zero runtime dependencies — `localStorage` is a browser API. Biome clean. |
| AQ8 / AQ11 | The flows that trigger writes | ✅ | *persists a single store change with exactly one setItem call*; nothing in `todoAddFlow` or `todoToggleDestroy` regressed. |

## 📦 Artifacts

- **Provider**: [`src/todoapp/persist.js`](../../src/todoapp/persist.js)
- **Boot wiring**: [`src/todoapp/main.js:28`](../../src/todoapp/main.js), [`:33`](../../src/todoapp/main.js), [`:43`](../../src/todoapp/main.js)
- **Tests**: [`tests/todoPersistence.test.js`](../../tests/todoPersistence.test.js)
- **Source of the write path**: [`src/todoapp/store.js:174`](../../src/todoapp/store.js) (`toggleAll`) and [`:191`](../../src/todoapp/store.js) (`clearCompleted`) — both `batch`-wrapped, which is what makes one-write-per-commit possible
- **Gate evidence**: [`docs/ticket-tracker.md` §5](../ticket-tracker.md) G3

### Test output

```
 Test Files  25 passed (25)
      Tests  351 passed (351)
```

---

### Known Limitations

- **No migration path.** Bumping `PERSIST_VERSION` discards the previous
  snapshot rather than migrating it. For a school TodoMVC that is the right
  trade — a migration bug is worse than a lost list — but it is a real
  limitation and a version-2 format would need a reader for version 1.
- **The whole list is serialised on every change — measured, not estimated.**
  At N = 10 000 a single `toggleTodo` performs exactly **one** `setItem` with a
  **557 806-byte (544.7 KiB, ~0.53 MB)** payload. `batch()` keeps it to one
  call, but one call is still the whole list. Measured with a throwaway probe
  that drives the real `src/todoapp/store.js` and `src/todoapp/persist.js`
  against a counting `localStorage` under the repository's own committed bench
  harness (`docs/evidence/bench/_harness.mjs`); the byte count was identical on
  three consecutive runs. Scaling is linear in N: 52.1 KiB at N = 1 000,
  539.9 KiB at N = 10 000, 5.46 MB at N = 100 000. Debouncing or write-behind
  would fix it; neither is built. **This figure is not in `docs/evidence/`** —
  the probe was not committed, so it is a one-off measurement reproduced by the
  recipe above rather than a standing artifact.
- **`localStorage` is synchronous.** A large `JSON.stringify` +
  `setItem` blocks the main thread. It is contained in a `try`/`catch` so a
  quota error cannot break the app, but it is still main-thread work. IndexedDB
  would be the async alternative and is not implemented.
- **The filter is not persisted.** Only `todos` is stored, not `filter`. A
  reload while the Completed filter is active returns to `#/`. This is
  defensible — the filter is view state, not user data — but it is a choice,
  not an oversight.
- **`editingId` is deliberately not persisted.** It is transient UI state kept
  outside `todoStore`; persisting it would restore a half-open edit box.
- **Private/incognito modes vary.** Where `localStorage` exists but throws on
  write, the app keeps working and the user simply loses persistence. Tested
  (QuotaExceededError, unavailable storage) but the behaviour across every
  browser's private mode is not.
- **A string `id` is accepted by the validator but never produced.**
  `addTodo` assigns numeric IDs. The validator is permissive here so a
  hand-edited or externally-written snapshot with string IDs does not get
  rejected outright; nothing in the app generates them.

### 🚀 Next Steps

- **D14** (Bonus Gate) — AQ25 is a judgement question, but the measured runtime
  and asynchronicity evidence in `docs/evidence/` now includes the persistence
  write path as a batched commit.
- **C14** — the cross-flow suite should assert that a reload restores the list,
  which is the one persistence behaviour that has no test today (it is tested
  at the provider level, not through a real page reload).
- **C16 interaction**: with persistence, `.main` and `.footer` now hide and
  reveal across a reload rather than only within a session — worth adding to the
  manual walkthrough in `docs/AUDIT-READINESS.md` §4.
