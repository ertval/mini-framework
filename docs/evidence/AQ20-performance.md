# AQ20 — Is the performance similar in this TodoMVC and other examples?

> Audit question: [docs/audit.md:55](../audit.md) — *"+Is the performance similar both in
> the student todoMVC and other examples?"* (Bonus section.)
>
> Ticket **D14**. All numbers below were produced by scripts in
> [bench/](bench/) on Node 24.11.0 with a happy-dom `Window`. Reproduce with `bun run bench`.

## Summary of the answer

**Partly, and only where it can be measured without a browser.** This repository can
show *what work it does per update* and *how that work scales*. It cannot show paint
time, and it has not benchmarked anyone else's TodoMVC build. The mechanism it does
demonstrate — one user action issues a **constant 10 DOM writes** regardless of whether
the list holds 10 rows or 1000 — is the property that would make the comparison
favourable, and it is measured, not asserted.

| Question part | Answered? | Evidence |
|---|---|---|
| What does one update cost in DOM writes? | Yes, measured | flat at 10 for N = 10 … 1000 |
| Does the update scale with list size? | Yes, measured | writes flat; CPU time still O(n) |
| Is it a VDOM framework? | Yes, by enforcement | no VDOM diff, no `innerHTML`, zero dependencies |
| How big is the payload? | Yes, measured | 12.31 kB JS / 4.57 kB gzipped |
| Is it faster than React's TodoMVC? | **No — not measured, not claimed** | would require building and measuring the other examples |
| What is the real paint time? | **No** | needs a browser; happy-dom has no rasteriser |

---

## 1. Bundle size and gzip size

Produced by `bun run build` (Vite 6.4.2, production mode):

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

Byte-exact, confirmed with `stat` and `gzip -9`:

```
$ for f in dist/index.html dist/assets/*.css dist/assets/*.js; do \
    echo "$f raw=$(stat -c%s $f) gzip9=$(gzip -9 -c $f | wc -c)"; done
dist/index.html raw=375 gzip9=274
dist/assets/index-BrgeSQVE.css raw=5652 gzip9=1851
dist/assets/index-CyVU3Grg.js raw=12306 gzip9=4574
```

| Artifact | Raw | gzip -9 |
|---|---|---|
| `dist/index.html` | 375 B | 274 B |
| `dist/assets/index-*.css` | 5 652 B | 1 851 B |
| `dist/assets/index-*.js` | 12 306 B | 4 574 B |
| **Total** | **18 333 B** | **6 699 B** |

> Re-derived at commit `4048f82` (2026-09-29). A content hash changes whenever any
> byte of any module does, so the JS filename and its byte count move with every
> source change; re-run the two commands above rather than trusting these numbers.

12.31 kB of JavaScript contains the entire framework *and* the TodoMVC application. The
5.65 kB of CSS is the official `todomvc-app-css` stylesheet
([src/todoapp/styles/todomvc-app.css](../../src/todoapp/styles/todomvc-app.css)),
required for visual parity with the reference examples.

**How this compares:** the requirement forbids React/Angular/Vue, so there is no
"React baseline" to diff against here, and this repository does not build one. What the
number does establish is the *floor*: a complete, working TodoMVC — router, store, event
system, DOM abstraction, persistence, and all 25 elements of the official DOM — ships in
under 5 kB gzipped of JavaScript with no runtime dependency to load first.

## 2. Zero dependencies, no VDOM, no `innerHTML`

**Zero runtime dependencies** is enforced by a test, not a promise:
[tests/compliance.test.js:231](../../tests/compliance.test.js) reads `package.json` and
asserts `Object.keys(pkg.dependencies).length === 0`. It currently fails the build if a
runtime dependency is added.

**No high-level framework** is enforced by two more tests in the same file: a package-name
blocklist of 50+ UI frameworks applied to every import specifier under `src/`
([tests/compliance.test.js:271](../../tests/compliance.test.js)), and a devDependency
scan ([tests/compliance.test.js:242](../../tests/compliance.test.js)).

**No VDOM and no HTML serialisation** is enforced at
[tests/compliance.test.js:290](../../tests/compliance.test.js): `innerHTML`,
`outerHTML`, computed `[innerHTML]`, and `document.write` are forbidden anywhere under
`src/`, after comments and string literals are stripped so prose cannot trigger a false
positive. The framework mutates real nodes in place — `createElement` calls
`document.createElement` and returns the live node ([src/framework/dom.js:160](../../src/framework/dom.js)),
and there is no second tree and no diff step anywhere in the codebase.

The reconciler that replaced the VDOM is `syncTodoList` in
[src/todoapp/components/MainSection.js:182](../../src/todoapp/components/MainSection.js):
it walks a `Map<id, HTMLElement>` of keyed rows, updates the ones that changed, moves the
ones that moved, and disposes the ones that are gone.

## 3. DOM-mutation scaling for one `toggleTodo`

This is the central measurement. `bench-list-delta.mjs` mounts the real TodoMVC app
([src/todoapp/App.js](../../src/todoapp/App.js)) seeded with N todos, then times and
counts a single `toggleTodo`.

Two independent counters are used, because they answer different questions:

- **`writes/toggle`** — every DOM sink is patched on its *prototype* (`setAttribute`,
  `removeAttribute`, `appendChild`, `removeChild`, `insertBefore`, `textContent`,
  `className`, `value`, `checked`) for the duration of one call. This counts the writes
  the framework *issues*.
- **`MutRec/toggle`** — a `MutationObserver` on the app container. This counts the
  mutation *records* the DOM delivers. Same technique as
  [tests/batchWiring.test.js:85](../../tests/batchWiring.test.js).

**Configuration:** warm-up 3 toggles, timed 30 toggles, observer 5 toggles. A fresh app is
mounted per N and unmounted afterwards, because the store is a module-level singleton and
a second mount would stack extra effects onto the same signal.

```
N (rows)  writes/toggle  MutRec/toggle  median ms  mean ms  p95 ms
--------  -------------  -------------  ---------  -------  ------
10        10             10             0.186      0.350    0.482
50        10             10             0.274      0.400    0.900
100       10             10             0.466      0.520    1.017
500       10             10             2.122      2.103    2.805
1000      10             10             3.974      4.610    7.962
```

That is **one recorded run**, pasted verbatim. The counts are exact; the timings are not
stable, so the table below gives the observed spread over **five consecutive runs** of the
same script on the same machine.

| N | `writes/toggle` | `MutRec/toggle` | median ms, 5 runs (min–max) |
|---|---|---|---|
| 10 | 10 (every run) | 10 (every run) | 0.147 – 0.280 |
| 50 | 10 (every run) | 10 (every run) | 0.227 – 0.355 |
| 100 | 10 (every run) | 10 (every run) | 0.364 – 1.514 |
| 500 | 10 (every run) | 10 (every run) | 1.265 – 2.141 |
| 1000 | 10 (every run) | 10 (every run) | 3.415 – 4.758 |

Read that split carefully, because it is the honest way to use this file:

- **The counts do not vary at all.** 10 writes and 10 mutation records, on every run, at
  every N. This is the claim the audit question is really about, and it is a structural
  property, not a timing.
- **The timings vary by up to 4x between runs at the same N.** The machine is a shared
  container. Do not quote a single millisecond figure from this repository.

`writes/toggle` and `MutRec/toggle` are **flat**. The script does not merely print them
and assert nothing: it compares the *set* of instrumented sinks written and the *set* of
`MutationRecord` types against the N=10 baseline and **throws** if either changes at a
larger N. Both sets are identical at every size.

**What those 10 writes are** (breakdown printed by the script at N=100):

| Sink | Writes |
|---|---|
| `removeAttribute` | 4 |
| `setAttribute` | 4 |
| `checked` | 2 |

The `MutationObserver` records say precisely which nodes, which is the more useful view.
Captured by resolving `record.target` for every record of one toggle at N=100:

| # | Record | Node |
|---|---|---|
| 1 | `attributes:class` | `li` — the toggled row gains `.completed` |
| 2 | `attributes:checked` | `input.toggle` inside `div.view` |
| 3–4 | `attributes:style` ×2 | `section.main` — `setNonEventAttribute` resets `style.cssText` then assigns `display` |
| 5–6 | `characterData` ×2 | `footer .todo-count` — the `<strong>` number and its " items left" text node |
| 7–8 | `attributes:style` ×2 | `button.clear-completed` — appears now that a completed todo exists |
| 9–10 | `attributes:style` ×2 | `footer.footer` |

That is the complete cost of one checkbox click: **the row, the checkbox, the counter, and
two visibility toggles.** Nothing else in the 100-row list is touched. The paired
`attributes:style` records are one logical write each — `style.cssText = ''` followed by
`Object.assign(style, value)` ([src/framework/dom.js:19](../../src/framework/dom.js)),
which happy-dom records as two.

## 4. Before and after the A11 equality guards

### 4a. Fresh measurement (the counts here are the load-bearing part)

`bench-prefix-comparison.mjs` recovers the pre-A11 `MainSection.js` from git
(`git show f5c2e97:...`, read-only) and measures both implementations with the same
probes. Only `MainSection` is mounted, so these counts are lower than §3 — a toggle also
updates the footer and section visibility there, which is why §3 sees 10 and this sees 6.

```
N     writes before  writes after  reduction  rec before  rec after  ms before  ms after
----  -------------  -------------  ---------  ----------  ---------  --------  ---------
10    73             6             12x        34          4          0.258      0.053
50    353            6             59x        154         4          1.085      0.201
100   703            6             117x       304         4          1.386      0.278
500   3503           6             584x       1504        4          7.919      0.809
1000  7003           6             1167x      3004        4          10.563     2.559
```

Three consecutive runs, same machine, for the millisecond columns:

| N | writes before | writes after | rec before | rec after | ms before (3 runs) | ms after (3 runs) |
|---|---|---|---|---|---|---|
| 10 | 73 (all runs) | 6 (all runs) | 34 | 4 | 0.279 – 0.293 | 0.068 – 0.133 |
| 50 | 353 (all runs) | 6 (all runs) | 154 | 4 | 1.029 – 1.160 | 0.178 – 0.204 |
| 100 | 703 (all runs) | 6 (all runs) | 304 | 4 | 1.614 – 1.852 | 0.196 – 0.331 |
| 500 | 3503 (all runs) | 6 (all runs) | 1504 | 4 | 8.132 – 8.399 | 1.380 – 2.303 |
| 1000 | 7003 (all runs) | 6 (all runs) | 3004 | 4 | 12.068 – 14.289 | 3.286 – 3.394 |

Before: **7 writes per row, every toggle** — 703 writes at N=100, 7003 at N=1000.
After: **6 writes per toggle, always.** The 117x reduction at N=100 and 1167x at N=1000
are the whole point: the ratio is not a constant, it grows with N, because the *before*
case was linear and the *after* case is constant.

The MutationObserver columns agree with the write probe and are *exactly* reproducible
across runs: 4 records after, and 30 records per 10 rows before.

The change itself is the equality guards in
[src/todoapp/components/MainSection.js:94](../../src/todoapp/components/MainSection.js)
(`syncRowClass`) and
[:116](../../src/todoapp/components/MainSection.js) (`syncRowChecked`), together with
the three inline guards in `updateTodoItem` starting at
[:157](../../src/todoapp/components/MainSection.js): each write is
now preceded by a comparison against the live DOM. The comparison is against the DOM
rather than a cached snapshot, so a row is self-healing if something else already changed
its class.

Note what the `ms after` column still does: it grows from 0.068 to 3.394 across the same
5.8x increase in N. The reconciler scans every row to decide it needs no change. Only the
writes collapsed.

### 4b. The historical figure — recorded, not reproduced

The A11 commit (`e36d5d0`) records:

> MainSection row updates are equality-guarded. One `toggleTodo` at N=100 went from 803
> DOM mutations to 6, and 1.70 ms to 0.33 ms.

**This repository cannot reproduce those two numbers.** The ad-hoc probe that produced
them was not committed, and no equivalent survives in the tree. What is stated above as
measured is a *fresh* measurement of the same two code paths, and it lands on a different
pair of figures — in the recorded run above, 703 → 6 writes and 1.386 → 0.278 ms at N=100
(range across three runs: 1.614–1.852 → 0.196–0.331 ms) — because the instrumentation
differs: 7 writes per row here versus whatever that probe counted, and happy-dom's timing
on a different machine.

The historical claim is therefore **carried as a record, not as a verified number**. The
verified claim is the one in §4a, and it is stronger anyway: the "after" figure is flat
across five list sizes, which a single N=100 measurement cannot show.

## 5. Honest limitations

These are real, and none of them is fixed by the numbers above.

**The update is O(n) in comparisons, O(1) in mutations.** The `median ms` column in §3
grows from 0.15–0.28 ms at N=10 to 3.4–4.8 ms at N=1000 — roughly linear. That is expected
and by design: `syncTodoList` still walks every visible row and runs the equality guards
on each, because a keyed reconciler has to check every row to know which one changed. The
flat 10 is the *number of DOM writes*, not the *amount of work done*. Anyone reading this
file should take away: the browser-side cost is constant, the JavaScript-side cost is not.

**There is no virtualisation.** At N = 10 000 a single toggle would still scan 10 000
rows. The reconciler is O(1) in writes but O(n) in reads, and nothing caps n. A windowed
list would be the next step and is not built.

**No paint time.** happy-dom is not a browser. There is no rasteriser, no style engine,
no compositor, and no layout. The millisecond figures are JavaScript execution only.
Actual `first-contentful-paint` and frame timing are unmeasured in this repository, and
`docs/bomberman/bomberman-bonus-gate.md` already records that no FPS verification exists
here. Nothing in this file changes that.

**No side-by-side against other TodoMVC examples.** AQ20 asks for a comparison. Producing
one honestly would mean building the React, Vue and Svelte TodoMVC examples from
todomvc.com, running all of them under the same harness, and reporting the spread. That
work is not done. What this file provides is the input such a comparison would need — the
per-update DOM write count and its scaling — plus a statement of the mechanism.

**Machine-specific, and visibly so.** All timings come from one shared container running
Node 24.11.0. Five consecutive runs of `bench-list-delta.mjs` at N=100 gave medians of
0.364, 0.375, 0.379, 0.418 and 1.514 ms. The *counts* are structural and reproduce exactly;
the *timings* do not. Re-run `bun run bench` on your own hardware before quoting a
millisecond figure — and prefer quoting a count.

## Reproducing

```bash
bun run bench                                    # §3, and the AQ23/AQ24 tables
node docs/evidence/bench/bench-prefix-comparison.mjs   # §4a (needs git history)
bun run build && stat -c%s dist/assets/*         # §1
bun run test                                     # the compliance tests cited in §2
```
