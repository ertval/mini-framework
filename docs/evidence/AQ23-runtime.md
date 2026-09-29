# AQ23 — Does the project run quickly and effectively?

> Audit question: [docs/audit.md:61](../audit.md) — *"+Does the project run quickly and
> effectively? (Favoring recursivity, no unnecessary data requests, etc...)"* (Bonus section.)
>
> Ticket **D14**. All numbers produced by scripts in [bench/](bench/) and by the real
> toolchain on Node 24.11.0 / Bun 1.3.12. Reproduce with `bun run bench`, `bun run build`,
> `bun run test`.

## Summary

Yes, with two stated qualifications. The app makes **no network requests of any kind** —
that is provable in one grep. It ships **zero runtime dependencies**. Boot and first render
are a fixed sub-millisecond skeleton that does not grow with list size. The framework's
tree walks are **iterative, not recursive**, so depth is not a failure mode, and there is
now **no recursive tree walk anywhere in `src/`** — see §6 for how that became true.

| Part of the question | Answer | Where |
|---|---|---|
| No unnecessary data requests | **Zero requests, provable in one grep** | §1 |
| Runtime dependencies | **Zero**, test-enforced | §2 |
| Boot and first render | sub-millisecond to ~1.5 ms, no trend with list size | §3 |
| Build time and output | 215 ms, 12.31 kB JS | §4 |
| Test suite runtime | 4.41–6.86 s for 379 tests (load-dependent) | §5 |
| Favouring recursivity | **Every tree walk in `src/` is iterative** | §6 |

---

## 1. "No unnecessary data requests" — provable in one grep

The TodoMVC is a fully local application. There is nothing to fetch, and the strongest
evidence is that the code contains no mechanism to fetch anything:

```
$ grep -rn "fetch(\|XMLHttpRequest\|WebSocket" src/
(no output — exit status 1)
```

`grep` exits 1 when it finds nothing, so this is a match count of **zero** across every
file under `src/` — framework and app alike. No `fetch`, no `XMLHttpRequest`, no
`WebSocket`. There is also no dynamic `import()` and no runtime asset load:

```
$ grep -rn "new Image\|\.src =\|import(" src/
(no output — exit status 1)
```

The **only** persistence the app performs is a synchronous `localStorage` read and write:

```
$ grep -rn "globalThis.localStorage" src/
src/todoapp/persist.js:39:		return globalThis.localStorage ?? null;
```

One line. The surrounding code guards it three ways
([src/todoapp/persist.js:37](../../src/todoapp/persist.js)): a `try`/`catch` because
browsers throw `SecurityError` on the *property access* inside a sandboxed iframe, a
`?? null` for runtimes with no storage at all, and a `try`/`catch` around `setItem` for
quota errors. Persistence degrades to a no-op rather than taking the app down. It is
best-effort by design and is not on the critical path to first paint — `hydrate()` runs
**before** mount ([src/todoapp/main.js:33](../../src/todoapp/main.js)) so the first
render already shows the restored list, and `start()` runs after mount.

The router reads `window.location.hash`. It is not a data request; the browser already
has it, and the framework's only listener is `hashchange`
([src/framework/router.js:106](../../src/framework/router.js)).

## 2. Zero runtime dependencies

`package.json` declares no `dependencies` key at all. That is not a convention, it is a
failing test:

- [tests/compliance.test.js:231](../../tests/compliance.test.js) — reads `package.json`
  and asserts `Object.keys(pkg.dependencies || {}).length === 0`.
- [tests/compliance.test.js:242](../../tests/compliance.test.js) — scans runtime *and*
  dev dependencies against a UI-framework blocklist.
- [tests/compliance.test.js:271](../../tests/compliance.test.js) — applies the same
  blocklist to every import specifier under `src/`.

Dev dependencies are four: `@biomejs/biome`, `happy-dom`, `vite`, `vitest`. None of them
ships to a browser. The 12.31 kB bundle in §4 is the complete runtime payload.

## 3. Boot, first render, and interaction cost

From `bench-boot.mjs` — the real `App()` skeleton, a real `createApp` mount, real store
actions. **Configuration: warm-up 10, samples 30** (cold-build table: warm-up 3, samples 7,
reduced because a 1000-row cold build allocates ~55 MB of happy-dom nodes per iteration
and 40 of them overrun the Node heap).

**A note on reading these tables.** The block below is one recorded run, pasted verbatim.
Because this machine is a shared container, the millisecond values move by up to ~2x
between runs. The tables that follow therefore report the **range over three consecutive
runs**. The counts (effect runs, write counts) are exact and reproduce identically every
time; treat only those as load-bearing.

**Boot** — `App()` constructing the TodoMVC skeleton, no mount. This does not read the
store, so it is measured once rather than per N:

| metric | median ms | mean ms | p95 ms |
|---|---|---|---|
| boot (skeleton only) | 1.0502 | 1.2971 | 3.9608 |

Across three runs the boot median was 0.6647, 0.7046 and 0.7707 ms — a consistent
sub-millisecond figure.

**First render** — `createApp()` mount plus the initial effect pass, empty list. The `todos`
column is shown to demonstrate that it does not affect the result:

| todos | render med ms | render mean ms | render p95 ms |
|---|---|---|---|
| 0 | 1.0476 | 1.1790 | 2.1650 |
| 10 | 0.7720 | 1.1215 | 1.5787 |
| 50 | 0.7874 | 0.9547 | 1.7680 |
| 100 | 0.9268 | 1.0061 | 1.4595 |
| 500 | 0.4600 | 0.5088 | 0.7251 |
| 1000 | 1.0174 | 0.9785 | 1.3635 |

Three runs, render medians (ms):

| todos | run A | run B | run C | all |
|---|---|---|---|---|
| 0 | 0.9068 | 0.9520 | 0.8407 | 0.84 – 0.95 |
| 10 | 0.5013 | 0.5821 | 0.5694 | 0.50 – 0.58 |
| 50 | 0.8284 | 0.8304 | 0.9058 | 0.83 – 0.91 |
| 100 | 0.9850 | 0.8793 | 0.7911 | 0.79 – 0.99 |
| 500 | 1.2654 | 0.4889 | 0.5195 | 0.49 – 1.27 |
| 1000 | 1.5327 | 0.5139 | 0.4734 | 0.47 – 1.53 |

No trend with N: every value is under 1.6 ms and the spread between the largest and
smallest N is smaller than the spread between runs. The skeleton is a fixed 25-element
tree, so list size is irrelevant to it.

**Cold build with content** — mount, then N rows reconciled in one commit. This is the
restored-session path, and it is the only table here that scales:

| todos | cold med ms | cold mean ms | cold p95 ms |
|---|---|---|---|
| 0 | 0.8518 | 0.8911 | 1.1325 |
| 10 | 2.3667 | 3.1650 | 6.6514 |
| 50 | 10.2617 | 18.1947 | 48.3330 |
| 100 | 10.6526 | 12.4626 | 25.6564 |
| 500 | 70.3640 | 69.4233 | 84.5118 |
| 1000 | 134.6464 | 133.0255 | 160.7019 |

Three runs, cold medians (ms):

| todos | run A | run B | run C | all |
|---|---|---|---|---|
| 0 | 0.9366 | 1.0492 | 0.9068 | 0.91 – 1.05 |
| 10 | 2.3266 | 2.4904 | 2.7784 | 2.33 – 2.78 |
| 50 | 6.5107 | 7.3423 | 10.5310 | 6.51 – 10.53 |
| 100 | 15.8563 | 14.9798 | 32.2234 | 14.98 – 32.22 |
| 500 | 67.8969 | 68.7231 | 77.7158 | 67.90 – 77.72 |
| 1000 | 142.9823 | 164.1118 | 128.7482 | 128.7 – 164.1 |

Roughly linear and dominated by node construction. At 1000 todos a cold build is ~150 ms
of JavaScript, which is the point at which virtualisation would stop being optional.

**Single user action** on a mounted app already holding N todos:

| N | toggle med ms | toggle mean ms | addTodo med ms | addTodo mean ms |
|---|---|---|---|---|
| 10 | 0.0729 | 0.1193 | 0.2490 | 0.3250 |
| 50 | 0.1866 | 0.2361 | 0.2249 | 0.2597 |
| 100 | 0.1741 | 0.1897 | 0.2580 | 0.3144 |
| 500 | 0.8683 | 0.9224 | 0.9348 | 1.0546 |
| 1000 | 3.4143 | 3.5637 | 2.8154 | 3.7222 |

Three runs, medians (ms):

| N | toggle | addTodo |
|---|---|---|
| 10 | 0.068 – 0.079 | 0.244 – 0.358 |
| 50 | 0.122 – 0.225 | 0.170 – 0.251 |
| 100 | 0.179 – 0.213 | 0.225 – 0.299 |
| 500 | 0.758 – 0.996 | 0.879 – 1.279 |
| 1000 | 2.430 – 2.687 | 2.710 – 3.760 |

**The action columns grow with N, and are not claimed to be flat.** Both actions map over
the whole array, and the reconciler re-scans every row. This is the O(n)-comparisons half
of the trade-off documented in [AQ20-performance.md](AQ20-performance.md) §5.

Two methodological notes, because they change how these numbers should be read:

- **Teardown is outside every timed region.** `unmount()` walks the whole subtree, so
  timing it with mount would have reported "mount scales with row count" for the wrong
  reason. The script separates them deliberately.
- **JavaScript only.** happy-dom has no rasteriser, style engine or compositor. Parsing,
  layout and paint are excluded by construction. Treat these as a floor.

## 4. Build time and output size

```
$ bun run build
$ vite build
vite v6.4.2 building for production...
transforming...
✓ 19 modules transformed.
rendering chunks...
computing gzip size...
../../dist/index.html                  0.38 kB │ gzip: 0.26 kB
../../dist/assets/index-BrgeSQVE.css   5.65 kB │ gzip: 1.85 kB
../../dist/assets/index-CyVU3Grg.js   12.31 kB │ gzip: 4.53 kB
✓ built in 215ms
```

Byte counts re-derived with `stat` and `gzip -9` at commit `4048f82`:

```
$ for f in dist/index.html dist/assets/*.css dist/assets/*.js; do \
    echo "$f raw=$(stat -c%s $f) gzip9=$(gzip -9 -c $f | wc -c)"; done
dist/index.html raw=375 gzip9=274
dist/assets/index-BrgeSQVE.css raw=5652 gzip9=1851
dist/assets/index-CyVU3Grg.js raw=12306 gzip9=4574
```

| | |
|---|---|
| Modules transformed | 19 |
| JavaScript | 12 306 B raw / 4 574 B gzip -9 |
| CSS | 5 652 B raw / 1 851 B gzip -9 (the official `todomvc-app-css`) |
| HTML | 375 B raw / 274 B gzip -9 |
| **Total** | **18 333 B raw / 6 699 B gzip** |
| Build time | 215 ms (three consecutive runs on an idle container: 222 / 235 / 223 ms; up to 421 ms with a second agent running) |

No code splitting, no lazy chunks, no polyfills: 19 modules in, 1 JS chunk out. Vite
reports a single 4.53 kB gzipped script because there is nothing else to ship. The JS
filename is a content hash: it changes whenever any module's bytes change, so re-run the
two commands above rather than trusting a filename quoted in any document.

## 5. Test suite runtime

```
$ bun run test
$ vitest run

 RUN  v4.1.4 /home/ertval/code/zone-modules/mini-framework


 Test Files  27 passed (27)
      Tests  379 passed (379)
   Start at  20:01:47
   Duration  4.44s (transform 2.50s, setup 0ms, import 5.07s, tests 6.99s, environment 20.45s)
```

Eleven runs on the same commit: **4.41 s – 6.86 s** (379 tests, 27 files, all passing
every time). The spread is machine load, not the suite: the 4.4 s figure was measured
while the container was idle, the 6.0–6.9 s figures while a second agent was running
suites in the same container (`load average` climbed from ~4 to ~15 across those runs).
The test *count* is the only figure to quote. Vitest breaks the total down as
`transform 2.50s · import 5.07s · environment 20.45s` — the environment figure is
cumulative across parallel workers, not wall-clock, which is why it exceeds the total.

The count also moves: earlier revisions of this file recorded 351 tests across 25 files.
Read the number off `bun run test`, not off this document.

## 6. Recursivity — the honest answer

**Every tree traversal in `src/` is iterative. There is no recursive tree walk left.**

| Function | File | Approach |
|---|---|---|
| `collectSubtreeNodes` | [src/framework/dom.js:83](../../src/framework/dom.js) | `while` loop with a `stack` array; iterates `childNodes` so text and comment nodes are visited too |
| `collectSubtreeEffects` | [src/framework/app.js:14](../../src/framework/app.js) | `while` loop with a `stack` array; iterates `children` |
| `syncTodoList` | [src/todoapp/components/MainSection.js:182](../../src/todoapp/components/MainSection.js) | `for` loops over a keyed `Map` |
| `getTodoItemParts` | [src/todoapp/components/MainSection.js:58](../../src/todoapp/components/MainSection.js) | three row-scoped `querySelector` calls, no traversal |

The reason for the iterative form is stated in the source: a pathologically deep component
tree must not overflow the call stack. This is the "favouring recursivity" the audit
question asks about, taken seriously — a naive recursive walker would be shorter and would
fail at depth.

### The one recursive helper that was removed, and why its reason was false

Earlier revisions of this file documented a recursive `findByClassName` in
`src/todoapp/components/MainSection.js` and gave its justification: *happy-dom's selector
parser is unreliable for the dashed class names TodoMVC uses, so the app avoids
`querySelector` here.*

**That justification is false, and it was falsified by direct probe.** A descendant
`querySelector` for every selector this app needs resolves under the installed happy-dom,
including the adjacency and state selectors the stylesheet depends on:

```
$ # probe against the installed happy-dom, real TodoMVC markup
OK    .toggle-all + label                  LABEL
OK    .todo-list li .toggle:checked + label LABEL
OK    .todo-list li .edit                  INPUT
OK    .todo-list li.editing .edit          INPUT
OK    .todo-list li.editing .view          DIV
OK    .todo-list li.completed label        LABEL
OK    .todo-list li .destroy               BUTTON
OK    .filters li a.selected               A
```

(`.todo-list li:hover .destroy` is the one selector that does not match — correctly so,
because no element is hovered in a synthetic document. That is a property of `:hover`, not
a dashed-class parsing failure, and the stylesheet test asserts the rule is *present* in
the file rather than that it matches.)

And it resolves on a **detached** node, which is the case the app actually hits:
`syncTodoList` calls `updateTodoItem` on a freshly created `<li>` *before*
`insertBefore` puts it in `.todo-list`, so the first lookup of every new row happens
while the row is not in the document. A descendant query matches inside a detached
subtree; only a *document*-scoped query would return `null` there.

Two other facts falsified the claim independently: the repository's own
`vitest.config.js:8-10` says the opposite ("Environment is `happy-dom`, matching the DOM
APIs the suites are written against (e.g. `section.todoapp` selectors)"), and the
production `src/` tree already used `querySelector` elsewhere. The false rationale had
been copied into ~14 test files, where it was equally untrue.

The helper was therefore removed. `getTodoItemParts` now issues three row-scoped
`querySelector` calls (`.toggle`, `.view label`, `.edit`) at
[src/todoapp/components/MainSection.js:65-67](../../src/todoapp/components/MainSection.js),
with the detached-node reasoning written into the JSDoc at `:44-50` so the next reader
does not "fix" it back into a document-scoped query. The replacement is covered by
`tests/todoMainSectionHelpers.test.js` (12 tests), including the detached-row cases that
motivated the removal and a source-shape test at `:358` —
*"has no function that calls itself"* — which fails the build if any self-recursive
function reappears in `MainSection.js`.

**The cost was real time.** The claim was repeated in code comments across the app and
the suites before anyone ran a probe. A justified-sounding rationale in a comment is
evidence about the author's belief, not about the runtime.

## 7. Limitations of this evidence

- **JavaScript only.** No paint, layout, or real-frame timing. happy-dom cannot model them.
- **Machine-specific, and visibly so.** This is a shared container. Five consecutive runs
  of `bench-list-delta.mjs` at N=100 gave medians from 0.364 to 1.514 ms. The
  *structural* numbers (rows rendered, effect runs, DOM writes) reproduce exactly; the
  millisecond figures do not. Re-run `bun run bench` locally and quote counts where
  possible.
- **Reduced sample count on the cold-build table.** 3 warm-up / 7 samples instead of
  10/30, for the heap reason stated in §3. The p95 of a 7-sample distribution is weak; the
  median is the number to use.
- **No FPS or frame-drop verification.** `createLoop` exists in the framework
  ([src/framework/ecs.js:403](../../src/framework/ecs.js)) but nothing in this
  repository runs a game loop or verifies frame timing.
  [docs/bomberman/bomberman-bonus-gate.md](../bomberman/bomberman-bonus-gate.md) records
  this as NOT PRESENT; nothing here changes that.
- **The audit question also says "etc…"**, which is open-ended. What is answered here is
  the two specific things it names: data requests, and recursivity.

## Reproducing

```bash
grep -rn "fetch(\|XMLHttpRequest\|WebSocket" src/     # §1 — expect no output
bun run build && stat -c%s dist/assets/*             # §2, §4
bun run test                                         # §2, §5
bun run bench                                        # §3, and the leak probe below
```

### Bounded work per update (the leak probe)

`bench-leak.mjs` measures subscriber teardown, which is the "effectively" half of the
question. 20 rows, one counting binding each, then `removals` rows dropped through each
teardown route; the count is how many bindings run for **one** subsequent signal write.
**5 repeats per cell.**

| removed | live rows | runs/write (`dispose`, shipped) | runs/write (`node.remove`, pre-fix control) | delta |
|---|---|---|---|---|
| 0 | 20 | 20 | 20 | 0 wasted |
| 5 | 15 | 15 | 20 | 5 wasted |
| 10 | 10 | 10 | 20 | 10 wasted |
| 15 | 5 | 5 | 20 | 15 wasted |

Work per update tracks the **live** row count, not the number of rows ever created. The
`node.remove` column is a deliberate control — the pre-fix route, not a code path this
repository ships — and it stays pinned at 20 forever, which is what a leak looks like.

An isolated probe with no app code involved reproduces the same gap directly against the
`createEffect` contract: 10 bindings, 5 rows detached with `node.remove()` and 5 with
`dispose()`, then one signal write notifies **10** bindings on the first route and **5** on
the second.
