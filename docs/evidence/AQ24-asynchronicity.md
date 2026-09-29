# AQ24 — Is the code using asynchronicity to increase performance?

> Audit question: [docs/audit.md:63](../audit.md) — *"+Is the code using asynchronicity to
> increase performance?"* (Bonus section.)
>
> Ticket **D14**. Numbers from [bench/bench-batch.mjs](bench/bench-batch.mjs), run via
> `bun run bench`.

## Summary

Yes, in one specific and well-bounded way, and no elsewhere. `batch()` defers **effect
notification** to a microtask and coalesces repeated notifications into a single commit.
It is wired into the two actions that rewrite the whole array — `toggleAll` and
`clearCompleted` — plus the persistence writer. Measured: a 10-write sequence drops from
10 effect runs to 1, and from ~3x the DOM writes to 1x.

The precision matters: **signal values are still written synchronously.** Only the
notification is deferred. Anything that reads the store immediately after a write inside
`batch()` sees the final value.

| Part | Answer |
|---|---|
| Is there an async mechanism? | `batch()` — microtask-deferred, coalescing notification |
| Where is it used? | `toggleAll`, `clearCompleted`, persistence `start`/`hydrate` |
| Measured gain | 10 effect runs → 1; 2.97x fewer DOM writes; 1.6–2.2x faster at N=100, 6.4–9.0x at N=1000 |
| Is anything else async? | No `setTimeout`, no `requestIdleCallback`, no `requestAnimationFrame` in TodoMVC — deliberately, §5 |
| Does it make the store action cheaper? | **No.** The array is still mapped K times. Only the DOM work collapses. |

---

## 1. What `batch()` actually does

The whole mechanism is two small functions — `notifySubscriber` at
[src/framework/store.js:53](../../src/framework/store.js) and `batch` at
[:70](../../src/framework/store.js) — spanning about 25 lines between them.

`batch(fn)` increments a module-level depth counter, runs `fn()`, and decrements it in a
`finally` — so the notification path is decided by whether the write happened inside a
batch window, and the counter cannot be left unbalanced by a throw:

```js
export function batch(fn) {          // src/framework/store.js:70
	_batchDepth++;
	try {
		return fn();
	} finally {
		_batchDepth--;
	}
}
```

`notifySubscriber` is the fork ([src/framework/store.js:53](../../src/framework/store.js)):

```js
function notifySubscriber(fn) {
	if (_batchDepth > 0) {
		_batchQueue.add(fn);       // a Set: the same subscriber queued twice collapses to one entry
		scheduleBatchFlush();
		return;
	}
	fn();
}
```

`scheduleBatchFlush` ([:15](../../src/framework/store.js)) guards on a `_batchScheduled`
flag and calls `queueMicrotask(flushBatchQueue)` — **the only `queueMicrotask` in the
entire `src/` tree**, confirmed by `grep -rn "queueMicrotask" src/`.

`flushBatchQueue` ([:34](../../src/framework/store.js)) drains the queue, and this is
where the second half of the benefit lives: because the queue is a `Set` of effect runners
rather than a list of writes, K writes that each notify the same subscriber produce exactly
one effect run.

### What is synchronous, precisely

This is the part most easily stated wrongly, so:

- **`set` writes the value synchronously.** Inside `batch(() => todoStore.setTodos(...))`,
  the signal's value is final by the time `batch` returns. Verified by
  [tests/batchWiring.test.js:120](../../tests/batchWiring.test.js), which asserts the
  store already holds the final value while the DOM still shows the old one.
- **Only the notification is deferred.** `notifySubscriber` is the only thing `batch`
  changes; the `value = …` assignment in `set` is unconditional
  ([src/framework/store.js:96](../../src/framework/store.js)).
- **A microtask, not a task.** `queueMicrotask` runs before the next paint and before any
  `setTimeout`. It is not observable to the user as a delay. The UI updates in the same
  frame; it just happens after the synchronous write block finishes.
- **It returns `fn`'s return value.** `batch` is transparent to its return value, so
  `hydrate()` can `batch(() => { todoStore.setTodos(todos); })` and still return its own
  boolean.

### The queue-drop-on-throw defect

An early implementation of `flushBatchQueue` let an exception escape the drain loop. One
throwing subscriber silently discarded every effect still queued behind it, leaving the UI
permanently half-updated with no error surfaced. The shipped version remembers the first
error, runs the remaining runners anyway, and re-throws once the queue is empty
([src/framework/store.js:34-51](../../src/framework/store.js)). That was a real bug,
found and fixed during A11 — see [../RETROSPECTIVE.md](../RETROSPECTIVE.md) §3.

## 2. Where it is wired in

| Call site | Line | Why |
|---|---|---|
| `toggleAll(completed)` | [src/todoapp/store.js:175](../../src/todoapp/store.js) | Rewrites every todo. Without batching, the list reconciler, the `#toggle-all` box, the footer counter and the `.main` visibility effect each run once **per todo**. |
| `clearCompleted()` | [src/todoapp/store.js:192](../../src/todoapp/store.js) | Same shape: one array filter, many dependent effects. |
| `hydrate()` | [src/todoapp/persist.js:253](../../src/todoapp/persist.js) | Wraps `rewindTodoIds` + `setTodos` so N restored todos produce one commit rather than N. Runs **before** mount ([src/todoapp/main.js:33](../../src/todoapp/main.js)). |
| `start()` writer | [src/todoapp/persist.js:277](../../src/todoapp/persist.js) | `batch(writeTodos)` inside the effect, so the effect owns a commit phase: one `setItem` per commit instead of one per write. |

`git log -S "batch(" -- src/todoapp/` returns exactly one commit, `e36d5d0` (A11). Before
that, `batch()` existed in the framework and was called from nowhere in the app — it shipped
as a latent capability. AQ24 was therefore a "does the API exist" answer until A11 made it
a "does the app use it" answer.

Note what is **not** batched: `toggleTodo`, `addTodo`, `removeTodo`, `editTodo`. Each is a
single signal write with a single dependent list effect, so there is nothing to coalesce
and batching them would only add a microtask of latency. That is the right call, not an
oversight.

## 3. Measured: batched vs unbatched

`bench-batch.mjs` runs the same sequence — 10 `toggleTodo` calls — two ways against the
same real app: unbatched, and wrapped in one `batch()`. Effect runs are counted with an
extra subscriber created after mount; DOM writes with the prototype probe. Both timing
variants include a microtask yield, so the batched column is never flattered by being
measured mid-flight.

**Configuration:** warm-up 2 sequences, 20 measured sequences per variant.

```
N     effect runs uni->bat  DOM writes ratio  unbatched med ms  batched med ms  batched mean ms  batched p95 ms  speedup (median)
----  --------------------  ----------------  ----------------  ---------------  ---------------  --------------  ----------------
100   10 -> 1               2.97x             4.242             0.874           1.066            1.762           4.85x
500   10 -> 1               2.97x             19.290            2.980           2.904            3.647           6.47x
1000  10 -> 1               2.97x             36.698            5.193           5.769            7.413           7.07x
```

The `speedup` column of a single run is noisy, so the table below reports the spread over
**five consecutive runs** of the same script on the same machine:

| N | effect runs | DOM write ratio | unbatched median ms (5 runs) | batched median ms (5 runs) | speedup (5 runs) |
|---|---|---|---|---|---|
| 100 | 10 → 1 (every run) | 2.97x fewer (every run) | 4.393 – 5.398 | 0.890 – 0.991 | 1.6x – 2.2x |
| 500 | 10 → 1 (every run) | 2.97x fewer (every run) | 16.116 – 20.540 | 2.783 – 3.124 | 3.4x – 7.9x |
| 1000 | 10 → 1 (every run) | 2.97x fewer (every run) | 36.732 – 40.042 | 5.404 – 6.015 | 6.4x – 9.0x |

Reading it honestly:

- **Effect runs: 10 → 1, exactly, on every run.** This is the coalescing, and it is
  deterministic — identical at every N, because it depends on the number of writes, not the
  list size.
- **DOM writes: a constant 2.97x reduction, on every run.** Not 10x, and it does not grow
  with N. The reason is instructive: the first write in a batch still has to reconcile the
  list, so most of the *DOM* work happens on write 1. What batching removes is the
  remaining nine reconciliations, each of which would otherwise rewrite every row's
  visibility and counter state. The 2.97x is the honest figure; claiming 10x would be false.
- **The speedup grows with N** (1.6–2.2x at N=100, 6.4–9.0x at N=1000) because the
  *unbatched* cost grows faster than the batched one. The batched path still pays one full
  O(n) scan; it just pays it once. At small N the microtask and the extra array allocation
  are a visible fraction of a short operation, which is why the N=100 figure is much
  closer to 1 than the counts suggest.

### What batching does NOT save

`toggleTodo` still maps over the whole array on every call
([src/todoapp/store.js:145](../../src/todoapp/store.js)). Batching 10 of them performs
10 array allocations and 10 full maps. The saving is entirely downstream: 9 fewer list
reconciliations, 9 fewer footer updates, 9 fewer visibility writes. A 2.97x DOM-write
reduction and a 1.6–9.0x wall-clock reduction is what that is worth — significant, but not
a 10x algorithmic improvement, and this document does not describe it as one.

## 4. Where the deferral is observable

Because notification is deferred, there is a window between the write and the DOM update.
That window is real and the app is written around it rather than in spite of it:

- [tests/batchWiring.test.js:120](../../tests/batchWiring.test.js) asserts the store is
  already final while `completedClasses(todoList)` is still all `false`. The divergence is
  the behaviour under test, not a bug.
- [tests/batchWiring.test.js:160](../../tests/batchWiring.test.js) asserts
  `clearCompleted()` has emptied the store while the list still has 3 rows, and that the
  list drops to 1 row only after the microtask flush.
- `toggleAll` and `clearCompleted` are therefore **not** safe to read the DOM from
  synchronously after calling. Nothing in `src/` does.

In a browser this costs nothing user-visible: a microtask runs before paint, so the
`await Promise.resolve()` in a test is not something a user would ever see as a frame.

## 5. Where async is deliberately NOT used, and why

`grep -rn "setTimeout\|requestIdleCallback\|requestAnimationFrame\|queueMicrotask\|async \|await " src/todoapp/`
returns **nothing**. The entire TodoMVC application is synchronous apart from the
`queueMicrotask` that `batch()` schedules inside the framework.

| Candidate | Why not |
|---|---|
| `setTimeout(fn, 0)` | Adds a macrotask. The browser would get a chance to paint a torn intermediate state, turning a fast in-frame commit into a visible flicker. `queueMicrotask` gives the same batching with no paint in between. |
| `requestIdleCallback` | For work that *can* be deferred to an idle period. There is no such work here: every write is a direct consequence of a user action, and deferring it would make the UI feel laggy rather than fast. It also has no Node/happy-dom implementation, so it would make the app untestable under the current suite. |
| `requestAnimationFrame` | The right tool for per-frame work — a game loop. `createLoop` uses it
([src/framework/ecs.js:281](../../src/framework/ecs.js)) and is exported for downstream
consumers, but TodoMVC is not a frame-driven application. Using rAF here would tie every
checkbox click to the next vsync, adding up to 16 ms of latency to a state change that
currently commits within a microtask. |
| `async`/`await` in app code | Same reason: no I/O to await. Introducing it would imply a latency that does not exist. |

The framework-level answer is the right shape for this problem: **defer within the
microtask queue, never outside it.** Coalescing without introducing a frame boundary is
the whole trick, and it is the only async primitive a list this size should reach for.

## 6. Limitations

- **happy-dom, not a browser.** These are JavaScript execution costs. A microtask's real
  cost in a browser also involves the rendering pipeline, which is not modelled here.
- **Shared machine, so the speedup column is noisy.** The `speedup` figure at N=100 ranged
  from 1.6x to 2.2x across five runs while `effect runs` and the DOM-write ratio were
  bit-identical. Quote the counts; treat the speedup as an order of magnitude.
- **The 10-write sequence is synthetic.** It exercises the same code path a user would
  hit with rapid clicking, but a human cannot reliably produce 10 synchronous writes in a
  few milliseconds. The realistic user-facing batched action is `toggleAll` and
  `clearCompleted`, one call each, which batch a single write and therefore coalesce
  their several *dependent effects* rather than repeated writes.
- **The `remove` control in `bench-leak.mjs` is not a shipped path.** Different script, but
  the same honesty rule applies throughout this directory.
- **No measurement of the microtask latency itself.** The framework adds one
  `queueMicrotask` per batch window. That cost is inside the batched columns above and is
  not separately attributed.

## Reproducing

```bash
bun run bench                                   # §3
grep -rn "queueMicrotask" src/                  # §1 — one hit, in store.js
grep -rn "setTimeout\|requestIdleCallback\|requestAnimationFrame" src/todoapp/   # §5 — no hits
```
