# Retrospective — mini-framework

> Answers audit questions **AQ26** (*"Did you learn anything from this project?"*,
> [docs/audit.md:69](audit.md)) and **AQ27** (*"Would you recommend/nominate this program
> as an example for the rest of the school?"*, [docs/audit.md:71](audit.md)).
>
> Ticket **D14**. Written in first person plural because the work was done by a team.
>
> **A rule we held ourselves to writing this:** every technical claim below is traceable
> to a file, a test, a git commit, or a measurement in [docs/evidence/](evidence/). Where
> we are not sure, we say so instead of asserting. Section 7 lists what we are *not*
> claiming.

## Which artifact answers which audit question

| Audit question | Line | Answered by |
|---|---|---|
| **AQ20** — Is the performance similar in this todoMVC and other examples? | [audit.md:55](audit.md) | [evidence/AQ20-performance.md](evidence/AQ20-performance.md) |
| **AQ23** — Does the project run quickly and effectively? | [audit.md:61](audit.md) | [evidence/AQ23-runtime.md](evidence/AQ23-runtime.md) |
| **AQ24** — Is the code using asynchronicity to increase performance? | [audit.md:63](audit.md) | [evidence/AQ24-asynchronicity.md](evidence/AQ24-asynchronicity.md) |
| **AQ26** — Did you learn anything from this project? | [audit.md:69](audit.md) | This document, §2–§5 |
| **AQ27** — Would you recommend this program as an example? | [audit.md:71](audit.md) | This document, §6 |
| **AQ25** — Do you think this project is well done in general? | [audit.md:65](audit.md) | Not separately evidenced. A judgement, not a measurement. §1 and §7 state the facts it would rest on. |

Full index: [evidence/README.md](evidence/README.md). All benchmark scripts live in
[evidence/bench/](evidence/bench/) and run with `bun run bench`.

---

## 1. What we set out to build

The brief ([docs/requirements.md](requirements.md)) asked for a framework — not a
library, and the distinction is the whole point. A library is called; a framework calls
you. Four capabilities were required: abstract the DOM, route, manage state, handle
events, plus a TodoMVC that could not be told apart from the official examples by
inspecting the DOM. The team tracked these as RQ1–RQ14
([docs/ticket-tracker.md](ticket-tracker.md) §"Requirements IDs"): RQ2–RQ5 are the four
capabilities, and the rest pin down no-prohibited-frameworks (RQ12), a runnable-from-root
project (RQ11), four documentation requirements (RQ7–RQ10), and DOM/structure parity
(RQ6, RQ14).

What we built is 2 427 lines of source (1 114 framework, 1 313 app) across seven
framework modules and nine app modules, with **zero runtime dependencies** and a
**12.31 kB** production bundle
(4.57 kB gzipped — [evidence/AQ20-performance.md](evidence/AQ20-performance.md) §1,
re-derived at commit `4048f82`; `wc -l src/framework/*.js` and
`find src/todoapp -name '*.js' | xargs wc -l`).

The outcome we did not expect: the hard part was never the reactivity. `createSignal` and
`createEffect` together are 65 lines
([src/framework/store.js:83](../src/framework/store.js) through `:147`) and were finished
early. The hard parts were a contract mismatch between the framework's own bootstrap and
the framework's own app (§3.1), a leak
that only appears after you delete things (§3.4), and a documentation file that described
APIs we had never written (§4.3). Each of those was found by a different kind of checking —
compilation, memory instrumentation, and adversarial reading respectively. That is the
single biggest thing we learned.

## 2. What we learned technically

### 2.1 Signals versus a virtual DOM, concretely

We chose signals over a VDOM at the start, and the project vindicated the choice — but
not for the reason we expected. We expected "less code". What we actually got is
**measurable work reduction**, and the measurement is in
[evidence/AQ20-performance.md](evidence/AQ20-performance.md) §3: toggling one checkbox in
a list of 1000 todos issues **10 DOM writes**, and the same is true at N=10.

The mechanism is the part worth understanding. There is no second tree, so there is no
diff step, so there is nothing to decide "what changed" — the answer is already known
when the signal is written. What replaces the diff is a **keyed reconciler**
([src/todoapp/components/MainSection.js:182](../src/todoapp/components/MainSection.js)) that
walks a `Map<id, HTMLElement>` and updates only what differs. `createElement` returns a
live DOM node; there is no serialisation step anywhere, and `innerHTML` is banned from
`src/` by a test
([tests/compliance.test.js:290](../tests/compliance.test.js)) precisely because a VDOM would
want it.

The lesson generalises: the VDOM is not slower because diffing is expensive. It is slower
because it makes you *reconstruct* nodes to compare them. Signals let you compare against
the real thing, which is already there.

### 2.2 The fixed-timestep decoupling is the hard part of the loop, not the callback split

`createLoop` ([src/framework/ecs.js:403](../src/framework/ecs.js)) runs `fixedUpdate(dt)` at
a constant rate and `render(extrapolation)` once per animation frame. The API split is
easy; the accumulator is not. The subtle part is
[src/framework/ecs.js:314-330](../src/framework/ecs.js): the per-frame delta is clamped to
`maxFrameTime` before entering the accumulator, so a 5-second tab background does not
produce 300 catch-up steps and lock the tab. Simulation time advances from elapsed
wall-clock, never from render cadence — a 30 fps machine runs the same number of fixed
steps per second as a 144 Hz one.

We also had to resist the obvious mistake: `dt` in **seconds** for `fixedUpdate`, because
`ECSWorld.runSystems(dt)` takes seconds, and **milliseconds** for the `requestAnimationFrame`
timestamp, because the DOM does. Mixing those up is a 1000x physics bug that no unit test
on a mocked callback would catch.

### 2.3 The render-intent commit phase had to become consumer-side

`docs/HIGH-FREQUENCY-ARCHITECTURE.md` §4 originally described a render-intent commit phase
as though the framework provided it. It does not, and it cannot, and working out *why* was
the most instructive design failure of the project.

The blocker is entity identity. In `ECSWorld`, `createEntity()` returns an **opaque
integer ID** ([src/framework/ecs.js:97](../src/framework/ecs.js)) — a `number`. A number
cannot carry a property, so the natural design `entity.ref = sprite` either throws in
strict mode or silently does nothing. There is no entity object to hang state on, and no
public collection of live entities to iterate.

The honest resolution was to delete the claim and keep the paradigm. The framework ships
`createLoop` and `ECSWorld`; a commit phase is consumer code that looks up an entity ID in
a `Map` the consumer owns, mutates node styles directly, and never touches a signal in the
hot path. [docs/bomberman/bomberman-bonus-gate.md](bomberman/bomberman-bonus-gate.md) now
states claim by claim what exists — `commitRenderIntents`, `world.commit()`,
`world.update()`, `world.entities` and `entity.ref` are all **NOT PRESENT**.

The lesson is about honesty in design docs, and it is uncomfortable: a plausible
architecture diagram is more dangerous than no diagram, because it reads as a promise.

## 3. What surprised us

### 3.1 The framework's only cleanup path could not be applied to the framework's own app

This one still makes us wince. `createApp` originally validated `root()` with
`rootElement instanceof Element` and threw `TypeError` otherwise
(recoverable with `git show f5c2e97:src/framework/app.js`). But `App()` returns a
**`DocumentFragment`** — deliberately, so `.todoapp` and `.info` render as siblings
without an extra wrapper ([src/todoapp/App.js:13](../src/todoapp/App.js)).

So the framework's own flagship app could not use the framework's own bootstrapper. We
found this when `dispose` arrived and we went looking for what could actually use it: the
answer was "the app we ship" — and it could not, because of a type guard. Widening it to
`Node` and capturing the real mount targets up front
([src/framework/app.js:60](../src/framework/app.js)) fixed it.

The fact that it had been wrong the whole time — undetected, per the A11 commit message, by
the 267 tests that were green before it (it records "Tests: 267 -> 336") — says something
about the difference between "the happy path is covered" and "the contract is
understood".

### 3.2 `batch()` had a queue-drop-on-throw defect

The original flush loop let an exception escape mid-drain:

```js
for (const fn of queue) {
    fn();            // throws -> everything still queued is silently discarded
}
```

One bad subscriber would drop every later commit and leave the UI permanently
half-updated, with no error surfacing anywhere. The shipped version records the first
error, drains the queue regardless, and re-throws once it is empty
([src/framework/store.js:34-51](../src/framework/store.js)).

The reason it survived to be found: no test threw inside a batch. The bug was not in the
happy path, it was in the *failure* path, and we had written no test that induced a
failure. The tests that exist now —
[tests/store.test.js:474](../tests/store.test.js) ("runs every queued effect even when one of
them throws") and [:509](../tests/store.test.js) ("reports the first error when several
effects throw") — are the direct answer to that, and they are the only tests in the batch
area that assert anything other than the happy path.

### 3.3 `batch` shipped unused for three and a half months

`batch` landed in commit `8503991` (B08, 2026-06-09) as a framework API, with 144 lines
of tests added alongside it. `git log -S "batch(" -- src/todoapp/` returns exactly one
commit — `e36d5d0` (A11, 2026-09-29). For the three and a half months in between the
capability existed, was tested, and was called from nowhere.

The consequences were concrete. The audit question *"is the code using asynchronicity to
increase performance?"* had the answer "the API exists" — which is not an answer. The
tests that existed proved `batch()` worked, not that anything used it, so a refactor could
have deleted every call site and the suite would have stayed green. Wiring it into
`toggleAll` and `clearCompleted` turned a latent capability into shipped behaviour
([evidence/AQ24-asynchronicity.md](evidence/AQ24-asynchronicity.md) §2). A feature is not
done when it is written; it is done when it is used.

### 3.4 A plain `node.remove()` does not tear down reactive effects

This is the one that took the longest to believe. `createSignal` holds its subscribers in
a `Set`, and each effect closure transitively captures the DOM node it writes to. So
removing a row with `node.remove()` unhooks it from the document but leaves a strong
reference chain alive: the signal keeps calling the effect, and the effect keeps mutating a
detached node. Forever. The DOM is clean, the tests pass, and the memory grows.

`bench-leak.mjs` makes it visible
([evidence/AQ23-runtime.md](evidence/AQ23-runtime.md), "Bounded work per update"): with
20 rows and 15 deleted, one signal write notifies **5** bindings with `dispose` and
**20** with `node.remove()`. The count tracks live rows, or it tracks rows ever created.

This one is worth dwelling on because nothing about the UI was wrong. The detached row was
not in the document, the rendered list was correct, every behavioural test passed, and the
devtools DOM looked clean. The failure was entirely in what the *store* still held a
reference to, which no test that asserts on the DOM can see.

`dispose(node)` ([src/framework/dom.js:116](../src/framework/dom.js)) stops every effect in
the subtree, drops the registry entry, and only then detaches. Its JSDoc says exactly why,
because the next person will try to optimise the `dispose` call away.

### 3.5 Smaller surprises worth recording

- **`textContent` writes are not safe to leave unconditional.** Assigning
  `label.textContent` destroys and recreates the text node, which is why it is
  equality-guarded alongside the attribute writes — the source says so at
  [src/todoapp/components/MainSection.js:136](../src/todoapp/components/MainSection.js)
  ("text nodes are no longer destroyed and recreated on every update"). We did not
  appreciate the cost before the write probe counted it.
- **We believed a limitation of happy-dom that does not exist.** For a long time the
  app and roughly fourteen test files carried a hand-rolled recursive `findByClassName`,
  justified in comments as *"happy-dom's selector parser is unreliable for the dashed
  class names TodoMVC uses"*. A direct probe falsified it: every selector the app needs
  resolves under the installed happy-dom, including `.toggle-all + label`, and a
  row-scoped `querySelector` resolves on a **detached** node too — which is the only
  case that mattered, because `syncTodoList` updates each new row before inserting it.
  The repository contradicted itself the whole time: `vitest.config.js:8-10` says the
  suites are written against happy-dom's DOM APIs. The helper is now three
  `querySelector` calls ([src/todoapp/components/MainSection.js:65](../src/todoapp/components/MainSection.js)),
  with a test that fails the build if any self-recursive function reappears. The cost
  was time and, worse, a confident false premise written into code. See
  [evidence/AQ23-runtime.md](evidence/AQ23-runtime.md) §6.
- **Node 24 defines `globalThis.navigator` as getter-only.** A plain assignment throws
  `TypeError: Cannot set property navigator`. The benchmark harness uses
  `Object.defineProperty`. We only found it by running the script.

## 4. What we got wrong, and how we found it

### 4.1 Mutation testing, and three tests that were green while the code was broken

The methodology that paid for itself was **mutation testing**: deliberately break the
source in a specific way, then check whether any test notices. A passing test suite
tells you the tests agree with the code. It does not tell you the tests agree with the
*behaviour you meant*. Three cases where it did not:

**The `preventDefault` / `cancelable` gap.** `handleEditKeyDown`
([src/todoapp/components/TodoItem.js:89](../src/todoapp/components/TodoItem.js)) calls
`event.preventDefault()` on Enter ([:95](../src/todoapp/components/TodoItem.js)) and on
Escape ([:101](../src/todoapp/components/TodoItem.js)). The test constructed its
`KeyboardEvent` **without** `cancelable: true`, and a non-cancelable event silently
ignores `preventDefault()` and leaves `defaultPrevented` false. Every test passed. The
assertion existed but was vacuous — a non-cancelable event cannot be cancelled, so the
test could never fail. Fixed by dispatching with `cancelable: true`
([tests/todoEditCancel.test.js:86](../tests/todoEditCancel.test.js), inside the `pressKey`
helper) and asserting `defaultPrevented` at
[:118](../tests/todoEditCancel.test.js), [:164](../tests/todoEditCancel.test.js) and
[:170](../tests/todoEditCancel.test.js). The comment at
[:77](../tests/todoEditCancel.test.js) now explains why the flag is mandatory, because the
next person will delete it as noise.

**`editTodo`'s return contract was untested.** `editTodo` returns a documented union —
`{removed: true, id}`, `{removed: false, id, text}`, or `null`
([src/todoapp/store.js:105](../src/todoapp/store.js)) — and no test asserted the shape.
The function could have returned `undefined` on every path and stayed green. It now has
direct unit coverage, including the guard that a non-string `text` returns `null` rather
than silently deleting the todo ([tests/todoStore.test.js:232](../tests/todoStore.test.js)).

**A dead `input.value` write on Escape.** The Escape handler re-seeded `.edit` with the
committed text, and the reactive list effect wrote the same value immediately afterwards.
Two writes, one visible result, the first one dead. Every test passed, because the
observable behaviour was identical. Mutation testing exposed it by making the duplicate
visible in the write count.

The pattern across all three: **the tests were green and the tests were wrong.** That is
the argument for the "adopt adversarial checking on day one" item in §5.

### 4.2 The `node.remove()` leak (§3.4) was found by a test written to measure it

Worth separating from the rest: the leak was not found by mutation testing. It was found
by writing a test whose assertion was *about the leak* — counting subscriber runs after
deletion ([tests/disposeLeak.test.js:227](../tests/disposeLeak.test.js)). Targeted
measurement finds memory bugs; mutation testing finds logic gaps. We needed both.

### 4.3 The documentation described APIs that did not exist

Two commits, one lesson.

D11 (`eb211d3`) found that `docs/HIGH-FREQUENCY-ARCHITECTURE.md` documented four ECS
methods that do not exist (`world.update`, `world.commit`, `world.entities`, and
`entity.ref` on an opaque integer id), that `docs/PRD.md` referenced a `component.js`
that was never written and a `router.navigate` that is deferred rather than implemented,
and that the Bomberman notes carried "eleven unbacked checkmarks" on performance
properties nothing measures.

The follow-up (`6b902ba`) found the same class of problem in the user-facing docs:
`docs/FRAMEWORK.md` and `docs/SDS.md` documented a `Component` base class, a
`commitRenderIntents` method, a `createApp` example that nested the app inside itself, and
a flagship `createElement` example that threw on `null` attrs — none of which exist. An
auditor copy-pasting from those files would have hit errors on the first example.

**On the "89 + 3 FRAMEWORK.md assertions and 30 SDS assertions" figure, stated
precisely:** the commit message of `6b902ba` records that every code example in both
files was executed under happy-dom before and after the correction, with those assertion
counts passing. That was a **one-off manual run inside that commit**. The probe was not
committed. There is no test, script, or harness anywhere in this repository that executes
a documentation example — `grep -rln "FRAMEWORK.md\|SDS.md" tests/ docs/evidence/bench/`
returns nothing — so **those examples have no regression guard**. If someone edits
`FRAMEWORK.md` tomorrow and introduces a wrong attribute-removal rule, the suite stays
green. The correction is real; the protection is not.

The lesson is not "write better docs". It is that **prose has no compiler**, so nothing
stops a confident-sounding paragraph from describing a function you did not write.
Executing the examples caught the batch; keeping the executor is what would stop the next
one, and we did not keep it.

## 5. What we would do differently

**Set the reactive-globals contract at the start, not in a helper.** We have no
`createApp`-equivalent bootstrap that installs `document` for a test or a benchmark; every
suite and every benchmark hand-rolls it
([tests/happy-dom.js](../tests/happy-dom.js), [evidence/bench/_harness.mjs](evidence/bench/_harness.mjs)).
The two copies have already drifted — the benchmark version needs
`Object.defineProperty` for `navigator` because Node 24 makes it getter-only, and the
test version does not — which is exactly the failure mode a shared helper would have
prevented.

**Write the leak test before the leak, not after.** The retention bug in §3.4 was
architecturally inevitable the moment `createSignal` held subscribers in a `Set`. One test
asserting "work per update tracks live rows" would have caught it on the day the keyed
reconciler landed.

**Make `MutationObserver` counting the default measurement.** The "803 mutations to 6"
figure in the A11 commit message cannot be reproduced, because the probe that produced it
was ad-hoc and was not committed. A committed probe
([evidence/bench/bench-list-delta.mjs](evidence/bench/bench-list-delta.mjs)) would have
made the claim checkable. **A number nobody can reproduce is a number nobody should
quote**, including us — which is why
[evidence/AQ20-performance.md](evidence/AQ20-performance.md) §4b carries the historical
figure labelled as a record and reports a fresh measurement beside it.

**Commit the probe, not just the number.** §4.3 is the pattern. The documentation-example
check that found four wrong APIs was run manually and then discarded, so the same class of
defect is still one careless edit away. An ad-hoc run that is not committed protects
exactly one commit. The same applies to the "803 mutations to 6" figure below.

**Adopt adversarial checking on day one, not at the gate.** All three of the §4.1 defects
were found in one late pass (A11). Any of them could have been found the day it was
written, at a fraction of the debugging cost. Mutation testing on a 200-line module takes
minutes.

**Say "not implemented" earlier.** `docs/HIGH-FREQUENCY-ARCHITECTURE.md` §4 and
`docs/PRD.md` both described components that were never built. The delay cost
[bomberman-bonus-gate.md](bomberman/bomberman-bonus-gate.md) — an entire document
dedicated to retroactively marking claims as false. Design docs that describe intentions
should be labelled as intentions, in the document, not corrected later.

## 6. Would we recommend this project as an example? (AQ27)

**Yes, qualified.** The conditions are part of the answer; an unconditional yes would be
the same overclaiming that produced the §4.3 problem.

### What a reader must already know

This is not a tutorial for learning the DOM. It assumes you already know what an event
listener is, what a hash is, and roughly what a virtual DOM is (precisely so the
comparison in §2.1 lands). And the reactive-globals bootstrap is a real gap: a reader who
wants to run a framework file outside the test suite has to discover how to install
`document` for themselves. That bootstrap also means the *test suites* are the best
worked example of the framework in this repository — and about a dozen of them reach for
a hand-rolled DOM walker instead of `querySelector` for no good reason (§3.5), which is
a poor thing for a reader to copy.

### What the documentation still does not cover

- **A worked "here is how I would add a feature" walkthrough.** The API is documented;
  the *process* of extending it is not.
- **Where the N=10 000 cliff is.** The reconciler is O(1) in DOM writes but O(n) in
  comparisons and is not virtualised. This is stated
  ([evidence/AQ20-performance.md](evidence/AQ20-performance.md) §5) but not designed for.
- **The mutation-testing technique itself.** §4.1 is the most useful thing in this
  document and it is not a tutorial. Anyone who picks up a test suite written this way
  would benefit more from the method than from the framework.

### Under what conditions it is a good example

- **As a signals-and-reconciler reference.** If you want to see fine-grained reactivity
  contrasted with a VDOM on identical features, the before/after measurement
  ([evidence/AQ20-performance.md](evidence/AQ20-performance.md) §4) is a real, reproducible
  artefact, not a claim. Good for this.
- **As a "what testing discipline looks like" reference.** The compliance guards in
  [tests/compliance.test.js](../tests/compliance.test.js) — forbidden packages, forbidden DOM
  sinks, enforced zero dependencies, all as tests rather than as conventions — are
  transferable to any JavaScript project, framework or not. The A11 follow-ups in §4 are a
  case study in finding them.
- **As an honesty-in-documentation case study.** [bomberman-bonus-gate.md](bomberman/bomberman-bonus-gate.md)
  and §4.3 together are, in our view, more valuable to a student than another reactive
  primitive. A framework that tells you exactly which claims it does not ship is rare.

### Where we would not recommend it

As a **production TodoMVC**. It has no TypeScript, no SSR, no accessibility audit beyond
the official classes, no error boundary around a throwing component, no
`createElement` fragment-return ergonomics beyond a `() => tag` thunk, and the reconciler
is not virtualised. It is an excellent teaching artifact and a rough production base. A
reader should take the *architecture* and write their own production layer.

**Our honest one-line recommendation:** yes, as an example of how to build and measure a
framework and keep its documentation honest — no, as a starting point you ship.

## 7. Known limitations and what we are not claiming

- **No paint, layout, or frame timing is measured anywhere.** Every benchmark runs against
  a happy-dom `Window` with no rasteriser, style engine, or compositor. Every
  millisecond figure in [evidence/](evidence/) is JavaScript execution cost only.
- **No FPS or frame-drop verification.** `createLoop` exists and is tested, but no
  performance property of it is verified. See
  [bomberman-bonus-gate.md](bomberman/bomberman-bonus-gate.md).
- **No comparison against other TodoMVC implementations.** AQ20 asks for one. Producing an
  honest one means building the React/Vue/Svelte examples and measuring them identically;
  that work is not done. The comparison is limited to this project's own scaling.
- **The "803 mutations to 6" figure in the A11 commit message is not reproducible.** The
  probe is not in the repository. See
  [evidence/AQ20-performance.md](evidence/AQ20-performance.md) §4b.
- **No documentation example is under test.** The `FRAMEWORK.md` and `SDS.md` samples were
  executed once, manually, inside `6b902ba`. No harness was committed, so nothing prevents
  a documentation example from regressing. See §4.3.
- **Benchmarks are single-machine, single-runtime, and visibly noisy.** Counts are
  structural and reproduce exactly on every run; millisecond figures do not. Five
  consecutive runs of `bench-list-delta.mjs` at N=100 gave medians from 0.364 to 1.514 ms
  on this shared container. Quote counts, not times.
- **No game is implemented.** `docs/bomberman/` is downstream design material, built
  nowhere.

## Where to look next

| If you want to audit… | Read |
|---|---|
| Performance, measured | [evidence/AQ20-performance.md](evidence/AQ20-performance.md) |
| Runtime cost, boot, leaks, recursivity | [evidence/AQ23-runtime.md](evidence/AQ23-runtime.md) |
| Async / batching | [evidence/AQ24-asynchronicity.md](evidence/AQ24-asynchronicity.md) |
| Which artifact answers which audit question | [evidence/README.md](evidence/README.md) |
| What this repository actually ships | [bomberman/bomberman-bonus-gate.md](bomberman/bomberman-bonus-gate.md) |
| How to use the framework | [FRAMEWORK.md](FRAMEWORK.md) |
| The technical spec | [SDS.md](SDS.md) |
