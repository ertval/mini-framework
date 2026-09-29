# Handout: Refactoring Ms. Ghostman onto mini-framework

**Audience:** coding agents working in the game repo.
**Game repo:** `/home/ertval/code/zone-modules/make-your-game`
**Framework repo:** `/home/ertval/code/zone-modules/mini-framework` (branch `ertval/audit-readiness`)

Read this whole file before writing code. Every claim here cites `file:line` in
one of the two repos — verify against the source, not against this document. If
this document and the code disagree, the code wins and the document is a bug.

**Citation convention:** `src/…`, `tests/…`, `index.html`, `vite.config.js`,
`vitest.config.js`, `biome.json`, `bootstrap.js`, `world.js`, `clock.js`,
`constants.js`, `main.ecs.js` and other bare source basenames are the **game**
repo. Framework files are always written with their `src/framework/` prefix
(`src/framework/store.js:83`, `src/framework/dom.js:159`) or
`mini-framework/docs/…`. If a bare path does not exist in the game repo, it is a
framework file.

---

## 0. The decision, and the default

**Is multiplayer in scope for this refactor?** Default: **no.** Port the
framework, record the gap, do not fork the game design. Confirm it in the
Phase-0 ADR rather than blocking on it — you need that ADR either way.

The Bomberman brief (`mini-framework/docs/bomberman/bomberman-req.md`) requires
2–4 players, a nickname page, a waiting room with a player counter, WebSocket
chat, and 20 s / 10 s lobby timers (`:3, :7, :11, :25, :29-51`). Eight of the
twenty-two functional audit questions are about that flow
(`mini-framework/docs/bomberman/bomberman-audit.md:7-33`), and question 1 is *"Was the mini-framework the only
technology used?"* — which the game currently fails.

**The game has none of it.** Verified: `grep -rniE "websocket|wss?://" src/ index.html`
returns nothing. There is no second player, no lobby, no server, and no chat.

Three documents govern the conflict and none of them resolve it:

- `make-your-game/AGENTS.md:38` — *"Gameplay: MUST preserve single-player gameplay."*
  Normative for that repo (`AGENTS.md:24`).
- `make-your-game/docs/requirements.md:11` — *"Your game will be single player only."*
- `mini-framework/docs/bomberman/BOMBERMAN-ARCHITECTURE.md:14` — already carries an
  explicit *"Unresolved contradiction"* note on exactly this question, calling the
  single-player line *"a stale header line in a downstream design note."*

So the multiplayer half of the Bomberman audit (questions 2–9 and 14) will still
fail after a correct refactor. That is a recorded gap, not something to paper
over — and it is why the ADR must adjudicate multiplayer as an explicit clause
alongside the framework ban.

**Do not** "fix" `mini-framework/docs/bomberman/bomberman-prd.md:16` on your own, and note that line is
**already annotated** as a contradiction — it points up at the "Unresolved
contradiction" note at `mini-framework/docs/bomberman/bomberman-prd.md:9`, and a
separate folder-wide disclaimer sits at `:11`. This repo has done that work; do
not redo it.

If multiplayer *is* ruled in scope, note two frictions: the production CSP is
`connect-src 'self'` with dev-only relaxation (`make-your-game/vite.config.js:36-52, :68`),
and Trusted Types runs a throwing default policy
(`make-your-game/src/security/trusted-types.js:19-28`).

---

## 1. What the game already is (read this before you plan anything)

**The game is not vanilla DOM.** It is a hand-rolled ECS with a
render-intent commit phase, a sprite pool, and a fixed-timestep clock. This is
the single most important fact in this document.

| It already has | Where | Size |
|---|---|---|
| Fixed-timestep loop, 60 Hz, `maxStepsPerFrame` 5 | `src/ecs/resources/clock.js:59-130` | 183 LOC |
| Render-intent buffer (preallocated typed arrays) | `src/ecs/resources/render-intent.js` | 231 LOC |
| Collect → commit two-stage render | `src/ecs/systems/render-collect-system.js` → `render-dom-system.js` | 221 + 378 LOC |
| Sprite pool (225 nodes, offscreen-hidden) | `src/adapters/dom/sprite-pool-adapter.js` | 174 LOC |
| `entityId → {type, element}` side table | `src/ecs/systems/render-dom-system.js:232` | — |
| Capability-gated resource store | `src/ecs/world/world.js:94-143` | 499 LOC |
| Phase scheduler (`meta`/`physics`/`logic`/`render`) | `src/ecs/world/world.js:16, :380-450` | — |
| Frame probe (600-slot ring, p95) | `src/main.ecs.js:85-195` | — |
| 107 unit/integration test files (1377 cases) + 18 Playwright specs | `tests/` | — |

Sizes above are **file** line counts, not the size of the cited range.

63 source files, 18,606 LOC. **Do not delete any of the above.** The framework
ships none of it — see `mini-framework/docs/bomberman/bomberman-bonus-gate.md:29-31` — so
"the framework does this for us" is false here. See §3 for the one genuine
danger: an agent who reads the bonus-gate table literally will conclude the game
has no pooling or commit phase and will rebuild working, audited code.

---

## 2. What mini-framework is

15 exports, zero runtime dependencies, no VDOM. Barrel is the only supported
public surface (`mini-framework/src/framework/index.js:1-6`); deep imports are unsupported.

**A name absent from this table means the framework does not ship it. It does
not mean the game lacks it — see §1 before you conclude anything from a gap.**

| API | Signature | File |
|---|---|---|
| `createElement` | `(tag, attrs = {}, ...children)` → real DOM node | `dom.js:159` |
| `mount` / `dispose` | `(node, container)` / `(node)` → teardown a subtree | `dom.js:188` / `dom.js:116` |
| `registerEffect` / `getElementEffects` | attach a stop fn to an element | `dom.js:48` / `dom.js:69` |
| `createSignal` | `(init)` → `[get, set]` | `framework/store.js:83` |
| `createEffect` | `(fn)` → `stop()` | `framework/store.js:105` |
| `createStore` | `(obj)` → keys + `setKey` pairs | `framework/store.js:158` |
| `batch` | `(fn)` → coalesce notifications into one microtask | `framework/store.js:70` |
| `EventBus` | `.on` / `.off` / `.emit` (singleton) | `events.js:36` |
| `createApp` | `({root, container})` → `{unmount}` | `app.js:86` |
| `createRouter` / `createRouterSignalSync` | hash routing | `router.js:13` / `router.js:148` |
| `ECSWorld` / `createLoop` | optional extension | `ecs.js:75` / `ecs.js:403` |

Install as a `file:` dependency pointing at the framework repo, or use a
workspace link. Consume as `import { … } from 'mini-framework'`.

---

## 3. The hard rule: the framework goes in the UI layer, not the loop

**Signals may drive the HUD, menus, overlays and the game-state FSM. Signals
may not drive the board, sprites, pellets, fire tiles, or anything touched per
frame.**

Why, mechanically — this is not a style preference:

- `createElement` makes a **fresh node per call** and registers a `createEffect`
  for every function-valued attribute or child (`dom.js:137, :176`).
- `createSignal`'s setter notifies **synchronously, with no equality check**
  (`framework/store.js:95-100`). Writing the same value re-runs the effect.
- `createEffect` re-runs **inline**, not scheduled (`framework/store.js:117-138`).

So a per-tile refactor — `createElement('div', { className: () => cellClass(i) })`
for the 165 board cells plus the full 225-node sprite pool (4 ghosts, a player,
5 bombs, up to 85 fire tiles, 130 pellets) — creates roughly 390 effect closures
and a subscriber `Set` per signal, each writing DOM synchronously inside a 60 Hz
loop. That breaks the two things the Bomberman audit measures directly:

- **Frame drops** (`mini-framework/docs/bomberman/bomberman-audit.md:59`)
- **Minimal paint** (`mini-framework/docs/bomberman/bomberman-audit.md:67`; the layer questions are `:69-73`)

It also breaks the game's own ≤500-element DOM budget, asserted at
`make-your-game/src/main.ecs.js:375, :387-399` and in
`tests/e2e/audit/audit.browser.spec.js:474-475`.

**The split:**

| Layer | Use | Keep as-is? |
|---|---|---|
| Board cells, sprites, fire, bombs, **pellets** | raw DOM writes in the commit phase | **Keep `render-dom-system.js` as it is** |
| Fixed-timestep simulation (25 systems) | typed arrays, typed dt | **Untouched** |
| HUD (6 metrics) | `createSignal` per metric | Refactor |
| 7 overlay screens | one `createSignal` for the FSM state | Refactor |
| Menu keyboard nav, settings, high-score list | declarative `on*` + derived attrs | Refactor |
| Adapter lifecycle / teardown | `createApp` + `dispose` | Refactor |
| Cross-adapter fan-out (`main.ecs.js:797-808`) | `EventBus` | Refactor |

The framework's own guidance agrees: `HIGH-FREQUENCY-ARCHITECTURE.md:53` and
`mini-framework/docs/bomberman/BOMBERMAN-ARCHITECTURE.md:20` both say the reactive layer is for the UI.

---

## 4. Do NOT port the ECS onto `ECSWorld`

Tempting, and wrong. `mini-framework`'s `ECSWorld` is missing four subsystems
the game is built on, and differs in three more:

| Game `World` | `ECSWorld` | Consequence |
|---|---|---|
| `getResource`/`setResource` with a **capability gate that throws** on undeclared access (`world.js:94-143`) | no resources at all | 25 systems lose their access contract |
| Phases `meta`/`physics`/`logic`/`render` (`world.js:16`); `runFixedStep` runs **N times per frame**, `runMeta`/`runRenderCommit` **once** (`bootstrap.js:1076-1093, :1104`) | `runSystems(dt)` — one flat pass | **loses the run-frequency split** and the meta-before-physics gate. Registration *order* inside a phase is preserved (`ecs.js:245` also runs in insertion order), so the two intra-`logic` ordering contracts survive; what breaks is "once per frame" vs "per fixed step". |
| `query(requiredMask)` — bitmask (`world.js:303`) | `query(names)` — name array | incompatible; game has 15 masks (`components/registry.js:24-50`) |
| Components are struct-of-arrays typed arrays indexed by recycled slot | per-entity plain objects in a `Map`; `addComponent` **rejects arrays** with a `TypeError` (`ecs.js:123-125`) | the game's data layout is the thing being rejected |
| Entities are `{id, generation}` with stale-handle protection and free-list recycling (`world/entity-store.js:25-72`) | monotonic `number`, never reused (`ecs.js:77, :98`) | **loses stale-handle safety** after deferred destroy |

The ordering contracts that *would* survive a flat pass, documented in-source:
`bootstrap.js:391` (power-up must run after collision), `bootstrap.js:400`
(level-progress before timer), `bootstrap.js:432` (hud last in logic). All three
are intra-phase registration-order constraints.

Also: `runSystems` calls `query()` per system per tick, and `query` allocates a
fresh array plus one object per match (`ecs.js:170-185, :245-247`). With 25
systems and up to `MAX_ENTITIES = 550` (`constants.js:232`) that is thousands of
allocations per frame. The game avoids this with a **version-keyed cache** in
its query index (`src/ecs/world/query.js:37-59`) plus preallocated intent
buffers. (Note: `entity-store.js:74-84` freezes its active-id array, but that
array is *allocated* on the way out — freezing gives mutation safety, not
allocation avoidance. The cache at `query.js:37-59` is the real mechanism.)

**Verdict: leave the ECS alone.** The framework's `ECSWorld` is for new
high-frequency consumers, not for porting an existing one.

Likewise **do not swap `createLoop` in for the game loop.** It is a fixed-timestep
clock with a different catch-up bound: no `maxStepsPerFrame`, so the catch-up
clamp is `maxFrameTime` (default 0.25 s → up to 15 steps in one frame)
(`ecs.js:254, :278, :317-320`) versus the game's 5 (`constants.js:33`). It also
gives no frame counter, no `alpha` for fixed steps, no pause flag, and no
`visibilitychange` resync — the game needs all four (`clock.js:97-100, :151-173`;
`main.ecs.js:599-619`). And `fixedUpdate` receives **seconds** while every game
system reads `context.dtMs` (`timer-system.js:100`, `life-system.js:84`): a
silent 1000× speed bug that reads as "the AI is broken".

---

## 5. Phase plan

Each phase is one branch and one PR. Follow the game repo's conventions in
`make-your-game/AGENTS.md` and `.github/pull_request_template.md` — branch
`<owner>/<TRACK>-<NN>`, gate `npm run policy`, and the required PR sections.
Note `.github/copilot-instructions.md:7-16` mandates RTK prefixes on shell
commands (`rtk git status`, `rtk npm test`).

### Phase 0 — unblock (do this first, it is a human gate)

`make-your-game/AGENTS.md:37` says:

> **Forbidden**: MUST NOT use canvas, WebGL, WebGPU, or rendering frameworks.

and `.github/pull_request_template.md:44` asks the reviewer to confirm
*"No Bloat: No framework imports or canvas APIs introduced."*

**This project is graded on using mini-framework** (`mini-framework/docs/bomberman/bomberman-audit.md:3-5`).
Those two rules directly forbid the thing being asked for. The escape hatch
already exists — `AGENTS.md:24`: *"If another document conflicts with this file,
AGENTS.md wins unless an approved ADR explicitly supersedes it."*

**Deliverable: a written ADR that supersedes two rules**, stating:

1. The framework ban applies to `src/ecs/**`, not to the UI layer. The
   simulation, the loop and the render commit stay framework-free.
2. Whether `AGENTS.md:38`'s single-player mandate is superseded by
   `mini-framework/docs/bomberman/bomberman-req.md:31` (2–4 players), or the multiplayer gap is recorded
   instead.

Without clause 1, every PR you open will be rejected by the gate you are trying
to satisfy. Clause 2 is free to add while you are there, and saves a second
escalation. Get it approved before phase 1.

### Phase 1 — dependency and test environment, no behaviour change

Add `mini-framework` as a `file:` devDependency. Prove it resolves:

```bash
npm install
node -e "import('mini-framework').then(m=>console.log(Object.keys(m).length))"   # expect 15
npm run sbom        # then COMMIT sbom.json + the lockfile together (run-checks.mjs:904 fails on a dirty lockfile)
```

No source changes in this phase.

Two things to settle here, because both block later phases:

- **The barrel is node-safe, the DOM calls are not.** Importing
  `mini-framework/src/framework/index.js` in plain Node works (15 exports).
  `createSignal`, `createEffect`, `createStore`, `batch`, `EventBus` and the
  ECS can be unit-tested as-is. But `createElement`, `createApp`, `dispose` and
  `registerEffect` touch `document`/`Element`, and the game's
  `vitest.config.js:13` is `environment: 'node'` with **no** happy-dom, jsdom
  or browser provider installed. Any Phase 2+ test that touches the DOM needs an
  environment the repo does not have.
  **Default:** add `happy-dom` to `devDependencies`, then either flip
  `vitest.config.js:13` to `'happy-dom'` globally or scope only the DOM suites
  with a `// @vitest-environment happy-dom` docblock — prefer the docblock, it
  changes the fewest existing tests. This is a `devDependencies` entry, so trap
  8 (the `dependencies` key) does not apply; the real cost is `npm install`, a
  lockfile update that **must be committed** (`run-checks.mjs:904, :927` fails the
  gate on a dirty lockfile), and `npm run sbom`.
  Heads-up: the CI SBOM step is currently **inert** — `sbom.json` is gitignored,
  so its `git diff --exit-code` always passes (`ARCHITECTURE-REVIEW.md:37`,
  High governance). A green SBOM step is not evidence; regenerate it anyway.
- A `file:` dependency symlinks the framework into `node_modules`. The
  forbidden-API scan is **not** scoped to `src/` — it walks every `.js/.mjs/.cjs/
  .ts/.tsx/.jsx/.html` file outside the gate's `IGNORED_DIRS`
  (`scripts/policy-gate/lib/policy-utils.mjs:29, :112-119`). The symlink is safe
  because `node_modules` is in that ignore set. The *source-header* check is the
  `src/,scripts/`-scoped one (`check-source-headers.mjs:38`).

*Do not vendor the framework into `src/`* — the source-header check only covers
`src/,scripts/` and would flag vendored files, and vendored library code is not
yours to reformat anyway.

### Phase 2 — HUD → signals

`src/adapters/dom/hud-adapter.js:137-189` currently re-derives all 6 strings
every frame and guards with `setTextContentIfChanged` (`:47-51`).

Replace the 6 `textContent` writes with 6 signals bound declaratively. **Keep
the change-detection guard** — `createSignal` has no equality check
(`framework/store.js:95-100`), so without it you re-run every dependent effect on every
set. Keep the 1 s `aria-live` throttle (`:31, :159`).

Verify: `tests/e2e/ui-layout.spec.js:19-26` asserts 6 exact HUD label strings;
`:72, :101` read `[data-hud="lives"] [data-hud-value]`. These must not change.

### Phase 3 — screens → signals

`src/ecs/systems/screens-system.js:55` already does edge-triggered
`if (currentState === previousState) return`. That *is* a signal. Replace
`screens-adapter.js`'s imperative `classList` toggles (`:82-83, :93-94`; the class
-name constants are at `:36-37`) with a `createSignal` for the FSM state bound
as a declarative attribute.

`src/adapters/dom/screens-adapter.js:457-498` builds up to 10 `<li>` imperatively
on every open — the clearest win in the codebase. `c-05-screens-navigation.spec.js:208`
asserts exactly one `.is-screen-visible`; keep that invariant.

Do **not** change the `data-screen`, `data-option`, `data-action` or
`data-high-scores-origin` attributes. **Five** Playwright specs assert on them
(`c-05:78-239`, `c-11:94-177`, `track-c-integration.spec.js:18-68`,
`audit.browser.spec.js:662-679`, `reduced-motion.spec.js:61-63`).

### Phase 4 — settings, toggles, event wiring

`main.ecs.js:797-808` is one closure funnel with four fan-out legs for audio settings. One signal
per setting collapses it. `screens-audio-toggle.js` and
`audio-loading-indicator.js` are boolean signals and class toggles.

Not quite "trivial", though: `c-11-settings-navigation.spec.js:176-177` asserts
the exact `aria-pressed` value and the exact `[data-audio-toggle-icon]`
textContent. That is an accessibility-state contract, not a class toggle —
preserve the ARIA attributes, not just the classes.

`input-adapter.js:281-288` keeps its `keydown`/`keyup`/`blur`/`visibilitychange`
listeners. They bind to `options.eventTarget || defaultWindowTarget`
(`input-adapter.js:164`), i.e. an element or the window, window by default.
That is an **input boundary**, not application DOM, and it is correct as-is.
The mini-framework compliance rule bans `addEventListener` in *application*
code; a window input adapter is the boundary case. Do not "fix" it by removing
blur or visibility handling — a real regression is tracked for the resume burst
it prevents.

### Phase 5 — lifecycle

`main.ecs.js:698-961` hand-wires **four** adapters (hud `:733`, input `:753`,
screens `:813`, audio `:880`) with manual teardown via the four setters
`bootstrap.js:1151, :1177, :1194, :1234-1256`. `createApp({root, container})` +
`dispose` + `registerEffect` genuinely replace this. This is the clearest case
where the framework removes real code.

### Phase 6 — teardown correctness (verify, do not skip)

The game keeps `entityId → {type, element}` (`render-dom-system.js:232`). Entities
are opaque integers in `ECSWorld`, so if any framework-managed node is ever
attached to an entity, teardown order must be:

```
dispose(node) → sideMap.delete(id) → destroyEntity(id)
```

A leaked `Map` entry keeps a detached node alive for the process lifetime, and
any `createEffect` on it keeps writing to detached DOM.

Keep `render-dom-system.js:261-276` — the frame-0 full pool release. `Map.clear()`
alone forgets entries without returning elements to the pool, so ghosts stay
frozen on their last transform across a restart.

### Phase 7 — multiplayer *(only if §0 says yes)*

Not a refactor. New project. Start from `mini-framework/docs/bomberman/bomberman-req.md:25-51`.

---

## 6. What will break, and what to do about it

| It breaks | Where | Response |
|---|---|---|
| 14 of the 18 Playwright specs assert structural selectors (all 18 touch the DOM) | `ui-layout.spec.js:17`, `board-reset.spec.js:16-94`, `map-border-integrity.spec.js:40-43` (locates cells by inline `--cell-row`/`--cell-col`), `explosion-render.spec.js:34-40`, `track-c-integration.spec.js:18-68` | **Do not touch the board DOM.** Phases 2–5 must leave it byte-identical. |
| DOM-count stability assertion | `audit.browser.spec.js:765-783` — fails if pooling is replaced by per-frame node creation | Never rebuild nodes per frame. |
| `will-change: transform` scan | `audit.browser.spec.js:785-806` — only `player`/`ghost` classes may have it | Do not add it elsewhere. |
| `canvas` must not exist | `audit.browser.spec.js:458` | The game already has none. Keep it that way. |
| `window.__MS_GHOSTMAN_RUNTIME__` / `__MS_GHOSTMAN_FRAME_PROBE__` | installed at `main.ecs.js:672-676`; used by 10 specs incl. `stress/race-condition.spec.js` | Must keep the same names and shapes. |
| Dynamic `import('/src/adapters/…')` in e2e | `c-05:42`, `c-11:59-60`, `c-09:34, :78` | Hard-coded dev-server paths. Do not move adapter files. |
| Coverage thresholds | `vitest.config.js:15-32` — 85/85/90/90 global, 75/70/80/80 for `main.ecs.js` | Any new `src/` file counts. Keep new files thin or tested. |
| Unused-export assertion | `tests/unit/dead-code/exports.test.js:68-114` | Any new barrel or re-export fails. |
| `index.html` head | `index.html:5` and `:17` load two frame-busters, one dead (`src/breakout.js`, 11 lines) | Touching the head is risky. Leave it. |
| 2-space indent, Biome | game repo uses `biome.json` 2-space, Biome 2.4.10; mini-framework uses tabs, Biome 2.4.12, and adds `noConsole`/`noForEach` as errors | **Match the game repo.** Two different formatters and rule sets. |

---

## 7. Traps

1. **The bonus-gate table will make you delete working code.**
   `mini-framework/docs/bomberman/bomberman-bonus-gate.md:29-31` says object pooling and the render-intent
   commit phase are "NOT PRESENT" in the framework. That is true *of the
   framework* and false *of the game*, which owns both. Do not rebuild them.
2. **`ARCHITECTURE-REVIEW.md` is a proposal, not a description** — and it is
   **untracked**, so it will not exist in a fresh clone. It says it is a proposal
   at `:325`: *"This report is a proposal document. No implementation was
   performed."* Its P0 items are unstarted. Fixing them is out of scope. Read
   the file from the working tree only, and do not make a PR depend on it.
3. **`sprite-pool-adapter.js:108-118` has a live defect.** On pool exhaustion
   with an un-warmed pool, `acquire` returns an element that was never attached
   and whose comment says the caller must attach it — and the only call site
   (`render-dom-system.js:302`) never does. Silent invisible sprite (logged at
   `ARCHITECTURE-REVIEW.md:39`). Do not port it unexamined; do not fix it
   opportunistically either. Note it in your PR.
4. **`bomberman-prd.md` is derived from, and already flags, its own conflict.**
   It is a derivative of `make-your-game/docs/game-description.md`, and its
   `:16` single-player line carries an inline note pointing **up at the
   contradiction note on `:9`**; a separate folder-wide disclaimer sits at
   `:11`. Its ASCII blueprints (`bomberman-prd.md:239-280`) differ from the
   shipped maps in one row of each level (1 cell in levels 1 and 2, 2 cells in
   level 3) — transcription drift, not a different map. The maps' own
   `asciiBlueprint` field matches their `grid` exactly, is validated for shape
   and never parsed (`map-resource.js:654-662`; the runtime uses the numeric
   `grid`). Trust the code and the JSON.
5. **`mini-framework/docs/bomberman/bomberman-prd.md:138` overstates scoring.** The ghost chain counter is
   frame-local, not "n ghosts in one chain" (`scoring-system.js:269-277`; the
   source comment says so).
6. **Two different test toolchains.** mini-framework's gate is `bun run test`
   (happy-dom). The game's is `npm run policy` (Vitest in `node` + Playwright).
   Both must pass; they do not substitute for each other.
7. **`createLoop` is not a drop-in for the game clock.** See §4.
8. **Do not add a `dependencies` key to the game's `package.json` casually.**
   It currently has none, and `tests/unit/security/package-config.test.js`
   asserts `private: true` and a specific script set.

---

## 8. Done criteria

Per `make-your-game/AGENTS.md:225-232`, plus this refactor's own:

- [ ] ADR from Phase 0 approved and merged.
- [ ] `npm run policy` passes (Biome, schema, unit tests, Playwright, SBOM).
- [ ] Zero Playwright specs changed selectors. If a spec needed changing, the
      refactor broke a contract — stop and reconsider.
- [ ] Frame probe still reports p95 ≤ 16.7 ms over 60 s, ≥ 60 FPS, no long
      tasks > 50 ms. Compare against the existing baselines in
      `docs/audit-reports/evidence/`. **Measure before and after** — do not
      assert the refactor is neutral.
- [ ] **DOM element count: know your starting number before you claim anything.**
      The gate is ≤ 500 (`main.ecs.js:375, :387-399`;
      `audit.browser.spec.js:474-475`), but the recorded baseline is **544**
      (`docs/audit-reports/evidence/perf-stats-raw.json:17`) and it was logged
      as a **PASS** on the looser "under 600 limit" reading
      (`docs/audit-reports/evidence/AUDIT-B-06.overall.md:15`). The conflict is
      already flagged as a High audit-integrity defect
      (`ARCHITECTURE-REVIEW.md:38`). So a fresh measurement of 544 is
      *inherited*, not a regression you caused. Measure the count in Phase 0,
      record it, and compare against **that** — do not discover the number at
      the end and assume you broke it.
- [ ] `src/ecs/systems/` still has zero direct DOM API calls outside
      `render-dom-system.js`. Note the gate only covers `src/ecs/systems/`
      (`scripts/policy-gate/run-checks.mjs:1019-1047`) — it will **not** catch a
      violation in `src/ecs/resources/` or `src/ecs/world/`, so check those
      yourself.
- [ ] Board DOM is byte-identical: 165 cells, same inline custom properties.
- [ ] No framework import inside `src/ecs/systems/`.
- [ ] If multiplayer was ruled in scope: nickname → waiting room with counter →
      chat → 20 s / 10 s timers, all demonstrated with two browser contexts.

## 9. Where the truth lives

| Question | File |
|---|---|
| What the game must do | `make-your-game/docs/requirements.md`, `docs/game-description.md` |
| How it is judged | `make-your-game/docs/audit.md`; `tests/e2e/audit/audit-question-map.js` |
| What the Bomberman brief adds | `mini-framework/docs/bomberman/bomberman-req.md` |
| How the Bomberman version is judged | `mini-framework/docs/bomberman/bomberman-audit.md` |
| Framework API | `mini-framework/docs/FRAMEWORK.md` |
| Game-loop guidance | `mini-framework/docs/HIGH-FREQUENCY-ARCHITECTURE.md` |
| What the framework does NOT ship | `mini-framework/docs/bomberman/bomberman-bonus-gate.md` |
| The multiplayer contradiction, already analysed | `mini-framework/docs/bomberman/BOMBERMAN-ARCHITECTURE.md:14` |
| Perf baselines to compare against | `make-your-game/docs/audit-reports/evidence/` |
| Normative constraints | `make-your-game/AGENTS.md` |

`ARCHITECTURE-REVIEW.md` in the game repo is **untracked** — read it from the
working tree if present, never depend on it.

When two of these disagree, the game repo's `AGENTS.md` wins for constraints
(`make-your-game/AGENTS.md:24`), and the code wins over every document.
