# Evidence Index — Bonus and Social audit questions

> Ticket **D14 — The Bonus Gate**. This file maps each Bonus/Social audit question
> in [../audit.md](../audit.md) to the artifact that answers it, and states plainly
> where the answer is *partial*.
>
> Every number quoted in these files was produced by a script in
> [bench/](bench/), on this machine, on the date in the commit that added them. Where
> a figure is a historical record rather than a fresh measurement, it says so.

## What is here

| Artifact | What it is |
|---|---|
| [../RETROSPECTIVE.md](../RETROSPECTIVE.md) | Engineering retrospective. Answers AQ26 and AQ27. |
| [AQ20-performance.md](AQ20-performance.md) | Is the performance similar to other TodoMVC examples? |
| [AQ23-runtime.md](AQ23-runtime.md) | Does the project run quickly and effectively? |
| [AQ24-asynchronicity.md](AQ24-asynchronicity.md) | Is the code using asynchronicity to increase performance? |
| [bench/](bench/) | The runnable scripts that produce every number above. |

## Audit question → artifact

| Audit question | Line | Status | Answered by |
|---|---|---|---|
| **AQ20** — Is the performance similar in this todoMVC and other examples? | [audit.md:55](../audit.md) | **Answered for the measurable part** | [AQ20-performance.md](AQ20-performance.md) + [bench/bench-list-delta.mjs](bench/bench-list-delta.mjs) + [bench/bench-prefix-comparison.mjs](bench/bench-prefix-comparison.mjs) |
| **AQ23** — Does the project run quickly and effectively? | [audit.md:61](../audit.md) | **Answered** | [AQ23-runtime.md](AQ23-runtime.md) + [bench/bench-boot.mjs](bench/bench-boot.mjs) + [bench/bench-leak.mjs](bench/bench-leak.mjs) |
| **AQ24** — Is the code using asynchronicity to increase performance? | [audit.md:63](../audit.md) | **Answered** | [AQ24-asynchronicity.md](AQ24-asynchronicity.md) + [bench/bench-batch.mjs](bench/bench-batch.mjs) |
| **AQ26** — Did you learn anything from this project? | [audit.md:69](../audit.md) | **Answered** | [../RETROSPECTIVE.md](../RETROSPECTIVE.md) §2, §3, §4 |
| **AQ27** — Would you recommend this program as an example? | [audit.md:71](../audit.md) | **Answered, qualified** | [../RETROSPECTIVE.md](../RETROSPECTIVE.md) §6 |

**AQ25** (*"Do you think this project is well done in general?"*,
[audit.md:65](../audit.md)) is a judgement, not a measurement, and no artifact here
answers it. The facts it would rest on are in
[../RETROSPECTIVE.md](../RETROSPECTIVE.md) §1 and §7.

## Running the benchmarks

```bash
bun run bench
```

Runs four scripts under Node 24. No new dependencies: they import only `happy-dom`
(already a devDependency, already used by `vitest.config.js`) and Node built-ins.

| Script | Answers |
|---|---|
| [bench/bench-list-delta.mjs](bench/bench-list-delta.mjs) | AQ20 — DOM writes and time for one `toggleTodo`, N = 10…1000. |
| [bench/bench-batch.mjs](bench/bench-batch.mjs) | AQ24 — batched vs unbatched effect runs, DOM writes, elapsed time. |
| [bench/bench-leak.mjs](bench/bench-leak.mjs) | AQ23 — subscriber teardown: `dispose` vs `node.remove`. |
| [bench/bench-boot.mjs](bench/bench-boot.mjs) | AQ23 — boot, first render, cold build, single action. |
| [bench/bench-prefix-comparison.mjs](bench/bench-prefix-comparison.mjs) | AQ20 — before/after the A11 equality guards. **Not in `bun run bench`**: it needs git history. |
| [bench/_harness.mjs](bench/_harness.mjs) | Shared DOM bootstrap, write probe, timing helpers. Not a benchmark itself. |

## What is deliberately NOT claimed

- **No browser paint numbers.** Every script runs against a happy-dom `Window`, which
  has no rasteriser, style engine or compositor. The time columns are JavaScript cost
  only. Real `first-contentful-paint` is not measured anywhere in this repository.
- **No comparison against React/Vue/Svelte TodoMVC builds.** AQ20 asks for a comparison
  with "other examples". This repository measures only itself, and states the
  mechanism (O(1) DOM writes) that would make such a comparison favourable, without
  asserting a number for anyone else's build.
- **No FPS or frame-drop claim.** `docs/bomberman/bomberman-bonus-gate.md` already records
  that no such verification exists here. Nothing in `docs/evidence/` changes that.
- **Historical numbers are labelled.** The A11 commit message (`e36d5d0`) records
  "803 mutations to 6, 1.70 ms to 0.33 ms" at N=100. That probe no longer exists in this
  repository and those figures are **not reproducible**. [AQ20-performance.md](AQ20-performance.md)
  reports a fresh measurement of the same two code paths instead, and explains the gap.
- **No documentation example is executed by any test.** The `FRAMEWORK.md` and `SDS.md`
  samples were run once, manually, in commit `6b902ba`; the probe was not committed and
  `grep -rln "FRAMEWORK.md\|SDS.md" tests/ docs/evidence/bench/` returns nothing. Nothing
  in this directory guards a documentation example against regression. See
  [../RETROSPECTIVE.md](../RETROSPECTIVE.md) §4.3.
- **A claim about happy-dom that was wrong is now stated in the past tense.** Earlier
  revisions of [AQ23-runtime.md](AQ23-runtime.md) justified a recursive `findByClassName`
  walk in the app by saying happy-dom's selector parser could not handle TodoMVC's dashed
  class names. A direct probe falsified that: every selector the app needs resolves,
  including on a detached node. The helper is gone; §6 of that file has the evidence.
