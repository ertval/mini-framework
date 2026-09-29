---
title: "docs(D): D11/D12/D13/D14 documentation accuracy, the C15 audit walkthrough, and gates G2/G3/G4"
---

# PR Implementation Report: D11 / D12 / D13 / D14 (with C15)

<!-- Filename: docs/pr-messages/D11-D12-D13-D14-documentation-and-gates-pr.md -->

## 🎯 Summary

Closes the four documentation-and-gate tickets and writes the artifact the
TodoMVC gate was missing.

- **D11 (G2, Documentation)** — already delivered in `eb211d3` and `6b902ba`:
  the docs were corrected against the source (four phantom ECS methods, a
  `Component` class and a `router.navigate` that were never implemented, eleven
  unbacked "Enforced" checkmarks). This PR records the sign-off and its
  evidence, and adds the gate verdicts.
- **D12 (G3, TodoMVC functional)** — this PR delivers **C15**, the systematic
  walkthrough of `docs/audit.md` AQ6..AQ18 in
  [`docs/AUDIT-READINESS.md`](../AUDIT-READINESS.md). Before this, G3's second
  criterion had no artifact to point at.
- **D13 (G4, Compliance quality)** — zero-dependency check, `bun run test` and
  `bun run lint`, with the **real command output pasted** into
  `docs/AUDIT-READINESS.md` §5.
- **D14 (Bonus gate)** — already delivered in `8e82407`:
  [`docs/evidence/`](../evidence/README.md) plus
  [`docs/RETROSPECTIVE.md`](../RETROSPECTIVE.md). This PR adds the G5 pointers
  to the tracker's gate section.

**Gate verdicts**: G2 **met**. G4 **met**. G3 **met for every individual audit
question, with one open item** — C14's single cross-flow integration suite does
not exist, and the ticket is the only 🟢 in the tracker. G5 **met**, with the
non-claims stated rather than implied.

## 🛠️ Key Changes

### New in this PR

- **`docs/AUDIT-READINESS.md`** _(new, 940 lines)_ — the C15 walkthrough:
  the canonical DOM skeleton; the vendored stylesheet's name, version and
  source; and one section per audit question AQ6..AQ18 giving the **verbatim
  question text with its `audit.md` line number**, manual DevTools steps, the
  expected result, the **named** automated test with its file and line, and the
  `src/todoapp/` implementation reference. Plus §3 (pointer table for the
  non-Functional questions), §4 (honest gaps), §5 (gate sign-off with real
  command output) and §6 (how the references were verified).
- **`docs/ticket-tracker.md`** — fully re-derived against the source:
  - C10, C11, C12, C13, C15, A11, D07, D11, D12, D13, D14 ⬜ → ✅
  - **A09 ⬜ → ✅** — a false negative: `tests/dom.test.js` (44) and
    `tests/store.test.js` (41) have existed since A08
  - **C16 and C17 added** to the Track C Sprint 2 table (implemented in
    `f5c2e97`, previously untracked)
  - **The duplicated C06 row removed** (it inflated Sprint 3 from 12 to 13)
  - **C14 ⬜ → 🟢**, with the reason and the specific missing test named
  - §7's stale `⚠️ UI not wired` (AQ14, AQ15) and `❌ not implemented` (AQ18)
    annotations removed, plus the omitted AQ20/AQ24/AQ25/AQ26/AQ27 rows filled
    in; the `⚠️`/`❌` legend deleted because no cell qualifies
  - §6 and §7 rebuilt; both gained the missing test pointers and their
    "last checked" dates moved from 2026-05-20 to 2026-09-29
  - §5 gate evidence filled in for G2, G3, G4
  - **Totals corrected**: 50 → **52** tickets; the size table was wrong before
    (`S 10 / M 35 / L 5`) and is now `S 26 / M 22 / L 4`, recounted row by row
  - **New §9 "Tracker Integrity"** recording nine spec deviations, including
    the `AGENTS.md` jsdom/`bun test` drift, the non-existent
    `src/framework/component.js`, and the deferred `router.navigate`
  - §8 queue replaced: Sprint 0, 1, 2 and 4 are complete
- **Six PR messages** (this directory): `C10-C11`, `C12-C16-C17`, `A11`, `C13`,
  `D07`, and this one.

### Delivered earlier and evidenced here

| Commit | Ticket | Content |
|---|---|---|
| `eb211d3` | D11 | `HIGH-FREQUENCY-ARCHITECTURE.md` rewritten against the real ECS surface; `PRD.md` drops the phantom `component.js` and marks `router.navigate` deferred; Bomberman docs corrected; `bomberman-bonus-gate.md` created with an ENFORCED / GUIDANCE ONLY / NOT PRESENT table |
| `6b902ba` | D11 | `FRAMEWORK.md` and `SDS.md` corrected against the implementation; every code sample executed under happy-dom (89 + 3 and 30 assertions) |
| `8e82407` | D14 | `docs/evidence/` (3 evidence documents + an index README, and 6 `.mjs` bench files — 5 probes plus the shared `_harness.mjs`) and `docs/RETROSPECTIVE.md` |

## 💡 Technical Decisions

- **`docs/AUDIT-READINESS.md` quotes the audit verbatim and cites a line
  number.** The audit file is a bare list of `######` headings with no IDs. Any
  summary risks drifting from it. Each section therefore opens with the exact
  text and `docs/audit.md:N`, so a reviewer can diff the two.
- **Every audit question names a specific `it(...)` title, not "see the test
  file".** A vague pointer is what produced the tracker's false claims in the
  first place. The titles were extracted from the Vitest JSON report and
  mechanically matched, and the counts are real.
- **The stale `⚠️`/`❌` markers were deleted, not corrected in place.** A legend
  defining states that no longer occur is itself a false signal, and a stale
  negative annotation is worse than no annotation because it invites an auditor
  to distrust a feature that works. The replacement is a positive claim with a
  named test — see the tracker's §7.1 correction table, which keeps the old
  text so the change is auditable.
- **The C15 ticket depends on C14, which is not ✅, and C15 is ✅ anyway.** C15
  is a *manual walkthrough*; C14 is a *single automated end-to-end suite*. They
  are different deliverables and the walkthrough does not depend on the suite
  existing. This is stated in the tracker's C14 status note rather than left
  implicit, because the dependency column in the sprint table implies otherwise.
- **C14 is 🟢, not ✅.** The instruction for this pass was explicit: do not
  flip a ticket to ✅ unless the tests can be named. There is **no** test that
  walks add → toggle → filter → clear in one scenario. The per-behaviour
  coverage is **thirteen per-behaviour app suites** — 14 files match
  `tests/todo*.test.js`, but `todoStore.test.js` is a store unit test that never
  mounts `App()`, so the tracker counts 13 — and every AQ6..AQ18 question has a
  named test. But that is not what C14 asked for, and saying otherwise would
  put a false claim in the very document whose purpose is to prevent them.
- **G3 is recorded as "met with one open item", not as a clean pass.** Its
  second criterion reads "Integration tests **and** manual browser checklist are
  complete". The manual checklist now exists (this document); the integration
  suite in its single-suite form does not. Rounding that up to ✅ would be the
  exact failure mode this refresh is correcting elsewhere.
- **Gate verdicts paste real output, not recalled output.** All three commands
  were run in this pass; the blocks in `docs/AUDIT-READINESS.md` §5 are the
  verbatim tails, timings included.
- **Record vs. measurement is labelled everywhere it matters.** The A11
  "803 mutations" figure from `e36d5d0` is quoted as a *commit record* and
  explicitly marked non-reproducible; the 703 → 6 figure from a committed probe
  is quoted as the *verified* one. `docs/evidence/AQ20-performance.md:218-235`
  does the same.
- **PR-message filename: `<ID>-<slug>-pr.md`.** `docs/AGENT_WORKFLOW.md:70`
  still mandates the bare `docs/pr-messages/<ID>.md`, and
  `docs/pr-messages/pr-template.md:6` contradicts it with its own filename
  comment. Measured with `git ls-tree -r HEAD --name-only docs/pr-messages`:
  **39 of the 45** tracked files use the `<ID>-<slug>-pr.md` form. The **6** that
  do not are `B01-ApplicationEventBus.md`, `B02-DeclarativeEventBinding.md`,
  `issue-24-register-effect-pr.md`, `pr-game-high-freq.md`, `pr-initial-docs.md`
  and `pr-template.md` — the last is the template rather than a message, and
  `issue-24-…` uses an issue number where the convention expects a ticket ID, so
  it is a near-miss rather than a plain violation. All 6 written here use the
  slug form, so the workflow doc is the outlier. Recorded in the tracker's
  §9.1 item 5 rather than silently diverging.
- **`AGENTS.md` was not edited.** It is READ-ONLY for this pass and carries two
  factual errors (jsdom, `bun test`). The drift is recorded in the tracker's
  §9.1 items 1 and 2 with a note that it needs a file owner.

## 🧪 Verification Results

### Automated Tests

- [x] `bun run test` passes — **351 tests across 25 files, 0 failing**.
- [x] `bun run lint` (Biome) passes — `Checked 55 files … No fixes applied`.
- [x] `bun run build` passes — 19 modules, `12.25 kB` JS / `4.51 kB` gzipped.
- [x] Zero runtime dependencies — `package.json` has no `dependencies` key.
- [x] Every test title cited in `docs/AUDIT-READINESS.md` was matched against
      the Vitest JSON report: **81 titles checked, 0 unmatched**.
- [x] All `src/...:N` citations in `docs/AUDIT-READINESS.md` resolve to an
      existing file and an in-range line: **60 checked, 0 dangling**. The same
      sweep over its `tests/...:N` citations: **67 checked, 0 dangling**, each
      landing inside an `it(...)` body.

### Gate table

| Gate | Criteria from tracker §5 | Verdict |
|---|---|---|
| **G2** Documentation | All docs markdown + required sections; examples aligned with current APIs | **MET** |
| **G3** TodoMVC functional | AQ6..AQ18 fully satisfied; integration tests **and** manual browser checklist complete | **MET for every AQ; one open item (C14)** |
| **G4** Compliance quality | No prohibited framework; test + lint pass | **MET** |
| **G5** Bonus (optional) | Performance/asynchronicity tickets complete; retrospective captured | **MET**, with non-claims stated |

### Gate evidence table

| Gate | Criterion | Met? | Evidence |
|---|---|---|---|
| G2 | All docs markdown | ✅ | 64 `.md` under `docs/` — **51 at `6b902ba` + 13 added by the three documentation commits** (`8e82407`, `eb211d3`, `9efed11`: 4 evidence/retrospective docs, `AUDIT-READINESS.md`, and 6 PR messages) — plus `README.md` + `AGENTS.md`. The only non-markdown files under `docs/` are the six `docs/evidence/bench/*.mjs` scripts. |
| G2 | Top-level overview (AQ3) | ✅ | `docs/FRAMEWORK.md:9` "Core Philosophy: No Virtual DOM", `:18` "Key Features" |
| G2 | Required examples (AQ4) | ✅ | `docs/FRAMEWORK.md:119` create+nest, `:171` attributes, `:244` events, `:261` signals, `:367` router |
| G2 | How it works (AQ5) | ✅ | `docs/FRAMEWORK.md:30` "Internal Mechanics: How it Works" |
| G2 | Examples aligned with APIs | ✅ | `6b902ba` executed every sample under happy-dom: 89 + 3 `FRAMEWORK.md`, 30 `SDS.md` |
| G3 | AQ6..AQ18 structure | ✅ | `docs/AUDIT-READINESS.md` §2; `tests/todoStructure.test.js` (16) |
| G3 | AQ6..AQ18 behavior | ✅ | `docs/AUDIT-READINESS.md` §2; 13 per-behaviour app suites (14 `todo*.test.js` files less `todoStore.test.js`, which never mounts `App()`) |
| G3 | Manual browser checklist | ✅ | `docs/AUDIT-READINESS.md` §2 — question text, steps, expected result, test, file:line |
| G3 | Single integration suite | ⚠️ | **C14 open.** Longest real chain: `tests/todoClearCompleted.test.js:88` (add ×3 → toggle ×2 → click clear) |
| G4 | No prohibited framework (AQ1) | ✅ | `tests/compliance.test.js` — 5 tests |
| G4 | `bun run test` | ✅ | output below |
| G4 | `bun run lint` | ✅ | output below |
| G4 | Build repeatable | ✅ | `emptyOutDir: true` (`vite.config.js:18`), locked by `tests/configHygiene.test.js:58` |
| G4 | Enforced in CI | ✅ | `.github/workflows/ci.yml`, asserted by `tests/configHygiene.test.js:64` |
| G5 | Bonus evidence | ✅ | `docs/evidence/` + 6 bench scripts, `bun run bench` |
| G5 | Social reflection | ✅ | `docs/RETROSPECTIVE.md` §2/§3/§4 (AQ26), §6 (AQ27) |
| G5 | Non-claims stated | ✅ | `docs/evidence/README.md:54`, `AQ20-performance.md:237` |

### Manual Audit (against `docs/audit.md`)

| Audit ID | Question | Verdict | Where answered |
|---|---|---|---|
| AQ2 | *"Is the documentation written in a markdown file?"* | ✅ | `AUDIT-READINESS.md` §5 G2 |
| AQ3 | *"…top-level overview of the framework's features?"* | ✅ | `FRAMEWORK.md:9`, `:18` |
| AQ4 | *"…code examples on how to create an element, add attributes, create an event and nest elements?"* | ✅ | `FRAMEWORK.md:119`, `:171`, `:244` |
| AQ5 | *"…an explanation on how the framework works?"* | ✅ | `FRAMEWORK.md:30` |
| AQ6 | *"Does it contain every element as the other todoMVCs examples?"* | ✅ | `AUDIT-READINESS.md` §2 AQ6 |
| AQ7 | *"Does it correctly correspond to those in the examples?"* | ✅ | §2 AQ7 |
| AQ8 | *"Can you add a to-do element to the to-do list?"* | ✅ | §2 AQ8 |
| AQ9 | *"…does the footer (element with class footer) appear as in other examples?"* | ✅ | §2 AQ9 |
| AQ10 | *"Can you check/uncheck a to-do element on the list?"* | ✅ | §2 AQ10 |
| AQ11 | *"Can you remove a to-do element off the list?"* | ✅ | §2 AQ11 |
| AQ12 | *"If you click on the Active button, do only the unchecked to-dos appear?"* | ✅ | §2 AQ12 |
| AQ13 | *"And if you click on the Completed button, do only the checked to-dos appear?"* | ✅ | §2 AQ13 |
| AQ14 | *"Does a Clear Completed button to-dos appear?"* | ✅ | §2 AQ14 |
| AQ15 | *"…does it remove only the checked to-dos?"* | ✅ | §2 AQ15 |
| AQ16 | *"When clicking on the Active and Completed buttons, does the URL change?"* | ✅ | §2 AQ16 |
| AQ17 | *"Does the counter change accordingly to your actions?"* | ✅ | §2 AQ17 |
| AQ18 | *"If you double click a to-do element on the list can you edit that element?"* | ✅ | §2 AQ18 |
| AQ20 | *"+Is the performance similar both in the student todoMVC and other examples?"* | ✅ (measurable part) | `docs/evidence/AQ20-performance.md` |
| AQ23 | *"+Does the project run quickly and effectively?"* | ✅ | `docs/evidence/AQ23-runtime.md` |
| AQ24 | *"+Is the code using asynchronicity to increase performance?"* | ✅ | `docs/evidence/AQ24-asynchronicity.md` |
| AQ26 | *"+Did you learn anything from this project?"* | ✅ | `docs/RETROSPECTIVE.md` §2, §3, §4 |
| AQ27 | *"+Would you recommend/nominate this program as an example?"* | ✅ (qualified) | `docs/RETROSPECTIVE.md` §6 |

## 📦 Artifacts

- **Audit walkthrough (C15)**: [`docs/AUDIT-READINESS.md`](../AUDIT-READINESS.md)
- **Refreshed tracker**: [`docs/ticket-tracker.md`](../ticket-tracker.md)
- **Bonus + social evidence (D14)**: [`docs/evidence/README.md`](../evidence/README.md), [`AQ20-performance.md`](../evidence/AQ20-performance.md), [`AQ23-runtime.md`](../evidence/AQ23-runtime.md), [`AQ24-asynchronicity.md`](../evidence/AQ24-asynchronicity.md), [`docs/RETROSPECTIVE.md`](../RETROSPECTIVE.md)
- **Benchmarks**: [`docs/evidence/bench/`](../../docs/evidence/bench/) — `bun run bench`
- **Corrected framework docs (D11)**: [`docs/FRAMEWORK.md`](../FRAMEWORK.md), [`docs/SDS.md`](../SDS.md)
- **PR messages in this pass**: [`C10-C11`](C10-C11-edit-commit-and-cancel-pr.md), [`C12-C16-C17`](C12-C16-C17-css-main-visibility-toggle-all-pr.md), [`A11`](A11-performance-hotpaths-pr.md), [`C13`](C13-localStorage-persistence-pr.md), [`D07`](D07-ci-pipeline-and-config-hygiene-pr.md), this file

### Gate output — `bun run test`

```
$ bun run test
$ vitest run

 RUN  v4.1.4 /home/ertval/code/zone-modules/mini-framework


 Test Files  25 passed (25)
      Tests  351 passed (351)
   Start at  18:48:07
   Duration  3.85s (transform 1.77s, setup 0ms, import 3.62s, tests 5.68s, environment 19.02s)
```

### Gate output — `bun run lint`

```
$ bun run lint
$ biome check .
Checked 55 files in 75ms. No fixes applied.
```

### Gate output — `bun run build`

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
../../dist/assets/index-CtTb4v0q.js   12.25 kB │ gzip: 4.51 kB
✓ built in 220ms
```

---

### Known Limitations

- **C14 is open.** One test that walks add → toggle → filter → clear in a
  single scenario does not exist. This is the only 🟢 ticket in the tracker and
  the only reason G3 is not a clean pass.
- **G3's manual checklist has not been executed by a second person.** It is a
  walkthrough a reviewer can follow, verified against source and tests, but
  "manual" here means *specified and checkable*, not *signed off in a browser by
  a human who is not the author*.
- **CI has never run green on GitHub Actions.** `.github/workflows/ci.yml` is
  committed and structurally asserted by a test; no hosted run is recorded here.
  G4's evidence is local `bun run policy` output plus the workflow file.
- **`AGENTS.md` still says jsdom and `bun test`.** READ-ONLY for this pass.
  Recorded in tracker §9.1 items 1–2. This is the most likely thing to mislead
  the next reader.
- **`docs/AGENT_WORKFLOW.md:70` contradicts the filename convention** this
  directory actually uses. Recorded in tracker §9.1 item 5.
- **`docs/evidence/README.md:31` calls audit.md:65 `AQ28`**; this tracker and
  `docs/requirements.md` call it `AQ25`. Recorded in tracker §9.1 item 6. Not
  fixed here because `docs/evidence/**` is not in this pass's scope.
- **No browser-based verification anywhere.** Every automated claim runs under
  happy-dom, which has no rasteriser, style engine or compositor. No paint
  time, no FPS, no screenshot comparison against the reference examples.
- **The `803 mutations` figure from `e36d5d0` is a record, not a measurement.**
  The probe was ad hoc and uncommitted. `docs/evidence/AQ20-performance.md:218-235`
  states this and supplies a committed, reproducible 703 → 6 measurement
  instead.
- **Ticket C15's dependency column lists C14**, which is not ✅. The ticket is
  still complete because a manual walkthrough does not require the automated
  suite, but the table's dependency arrow is misleading and was not rewritten.
- **Two Track C tickets (C16, C17) were untracked** when this pass started. They
  are now in the Sprint 2 table, but their original implementation commit
  (`f5c2e97`) never carried a tracker update, so any branch that predates this
  refresh will still show them as missing.

### 🚀 Next Steps

- **C14** — the only functional work left. One `tests/todoUserFlow.test.js`,
  seeded from a cold boot, driving add → toggle → filter → edit → clear in a
  single scenario. That closes G3's second criterion and turns the last 🟢 into
  ✅.
- **AGENTS.md** — needs an owner. Two factual corrections (jsdom → happy-dom,
  `bun test` → `bun run test`) and one stale tree entry
  (`src/framework/component.js` does not exist).
- **Run CI once** on a branch so G4's claim of a working pipeline is backed by a
  hosted green run rather than only by local output.
- **`docs/evidence/README.md:31`** — rename `AQ28` to `AQ25`, or add `AQ28` to
  the requirements list if the numbering is intentional.
