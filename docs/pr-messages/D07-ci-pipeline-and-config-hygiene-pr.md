---
title: "ci(D): D07 CI pipeline, single test config, and source-level compliance guardrails"
---

# PR Implementation Report: D07

<!-- Filename: docs/pr-messages/D07-ci-pipeline-and-config-hygiene-pr.md -->

## 🎯 Summary

Makes the quality gates enforceable rather than aspirational, and fixes three
configuration defects that were quietly weakening them.

1. **CI pipeline.** `.github/workflows/ci.yml` runs lint, test, build and the
   aggregate policy as four **separate steps**, so a red test and a red Biome
   run are distinguishable in the job log instead of collapsing into one
   failure. Installs with `--frozen-lockfile`.
2. **Duplicate test config removed.** `vite.config.js` had a `test` block.
   With `root: 'src/todoapp'`, forcing the old config made Vitest inherit the
   app root and **silently relocate the test root** — tests were only found via
   a `../../tests/**` glob that escaped it. It now fails loudly instead, and
   `vitest.config.js` is the single test config.
3. **The `jsdom` devDependency was never used.** The suites run on
   **happy-dom**; `jsdom` was installed, unused, and misdescribed three
   documents. Removed, and a test now fails the build if it comes back.
4. **Source-level guardrails.** `tests/compliance.test.js` grew from a
   package-name check into a static analysis pass over every file in `src/`:
   no prohibited framework import, no `innerHTML`/`outerHTML`/`document.write`
   (the no-VDOM claim), and no `addEventListener` in the app (the declarative
   binding claim).

## 🛠️ Key Changes

- **`.github/workflows/ci.yml`** _(new, 45 lines)_: triggers on push and pull
  request across `'**'`; `concurrency` group with `cancel-in-progress`; minimal
  `contents: read`; `ubuntu-latest`, `timeout-minutes: 10`; Bun 1.3.12 via
  `oven-sh/setup-bun@v2`; `bun install --frozen-lockfile`; then `bun run lint`,
  `bun run test`, `bun run build`, `bun run policy`.
- **`vite.config.js`**: the duplicate `test` block removed. A comment at `:3-7`
  records why the block must not come back.
- **`vitest.config.js`** _(new)_: single source of test config —
  `environment: 'happy-dom'`, `include: ['tests/**/*.test.js']`,
  `passWithNoTests: false`.
- **`package.json`**: `jsdom` dropped from `devDependencies`; `test` script is
  `vitest run`; `policy` script is `lint && test && build`.
- **`bunfig.toml`**: comments now state plainly that the `[test]` block applies
  to **Bun's own runner only**, that `vitest.config.js` is authoritative, and
  that `bun test` **fails today** because the preload does not publish every Web
  API the TodoMVC suites touch (`FocusEvent`).
- **`tests/compliance.test.js`**: 5 tests, up from 2. New source-level block
  walks `src/` (53 blocked package names, four specifier patterns) and
  `src/todoapp/` (raw `addEventListener`).
- **`tests/configHygiene.test.js`** _(new, 7 tests)_: locks the config
  invariants, including that the CI workflow exists and uses a frozen lockfile.
  > **Provenance.** The `ci(D)` commit `f36a52a` touched **no** `tests/` file —
  > `git show f36a52a --name-only` lists only `.github/workflows/ci.yml`,
  > `bun.lock`, `bunfig.toml`, `package.json`, `vite.config.js` and
  > `vitest.config.js`. Both test files were committed one commit earlier, in
  > `e36d5d0` (A11/C13). They are listed here because they are the assertions
  > that lock D07's config work, not because D07 introduced them.
- **`docs/ticket-tracker.md`**: D07 flipped ⬜ → ✅.

## 💡 Technical Decisions

- **The ticket says "Configure `bun test` to run all unit and integration
  tests."** The gate is **`bun run test`** (→ `vitest run`). `bun test` invokes
  Bun's own runner; `bunfig.toml:8-10` records that it fails today because the
  preload does not publish `FocusEvent`, which the edit-commit suite dispatches.
  Following the ticket literally would have produced a red pipeline. Recorded in
  `docs/ticket-tracker.md` §9.1 item 2.
- **Four steps, not one combined command.** `bun run policy` alone would satisfy
  the ticket and hide *which* gate failed. Separate steps make the failure
  legible in the job log, which is the point of CI.
- **`--frozen-lockfile`, not a plain install.** A green pipeline on a mutated
  `bun.lock` is not a signal. This makes CI test the committed lockfile.
- **Removing the `test` block from `vite.config.js` rather than from
  `vitest.config.js`.** The duplicate was in the Vite file. Deleting it there
  removes the failure mode: Vitest can no longer inherit `root:
  'src/todoapp'`. Both files now carry a comment pointing at the other so
  neither block is re-added by accident.
- **The guardrails are static analysis, not convention.** "Do not use React" is
  unenforceable as a code review note. Scanning every import specifier under
  `src/` against a 53-name blocklist is. `preact`, `@preact/signals`, `snabbdom`
  and `virtual-dom` are in that list: the requirement is not just the four
  libraries the audit names.
- **Comments and string literals are stripped before the sink scan.**
  Otherwise a doc comment mentioning `innerHTML` fails the build. The stripper
  keeps import specifiers intact for the framework scan (they *are* strings), so
  there are two strippers for two jobs.
- **The `addEventListener` ban is scoped to `src/todoapp/`, not `src/`.** The
  framework legitimately owns one `addEventListener` call site
  (`src/framework/dom.js:166`) — that is how declarative `on*` binding works.
  The requirement is that the *app* does not bypass the framework, so the ban
  is exactly that.
- **`configHygiene.test.js` exists because comments decay.** Every invariant
  this PR fixes is a one-line change away from regressing, and three of them had
  already been fixed once. `does not depend on an unused jsdom` in particular
  turns "we removed it" into "it cannot come back".

## 🧪 Verification Results

### Automated Tests

- [x] `bun run test` passes — **351 tests across 25 files, 0 failing**.
- [x] `bun run lint` (Biome) passes — `Checked 55 files … No fixes applied`.
- [x] `bun run build` passes.
- [x] 12 tests back the config invariants: 5 in `compliance.test.js` (2
      pre-existing + 3 new source-level ones) and 7 in `configHygiene.test.js`.
      Committed in `e36d5d0`, one commit before the `ci(D)` commit `f36a52a` —
      see the provenance note under Key Changes.

### Compliance table (`tests/compliance.test.js`)

All 5 `it(...)` titles, verbatim.

| Test title | Result |
|---|---:|
| *should have zero runtime dependencies (RQ12, AQ1)* | ✅ |
| *should not use prohibited frameworks (RQ12, AQ1)* | ✅ |
| *should not import a high-level framework anywhere under src/ (RQ12, AQ1)* | ✅ |
| *should not use innerHTML/outerHTML/document.write under src/ (AQ20)* | ✅ |
| *should not call addEventListener under src/todoapp/ (RQ13)* | ✅ |

### Config-hygiene table (`tests/configHygiene.test.js`)

All 7 `it(...)` titles, verbatim.

| Test title | Result |
|---|---:|
| *declares no runtime dependencies at all* | ✅ |
| *exposes the required scripts* | ✅ |
| *does not depend on an unused jsdom* | ✅ |
| *keeps test configuration out of vite.config.js* | ✅ |
| *keeps vitest.config.js as the single test config on happy-dom* | ✅ |
| *empties the outDir so builds are repeatable* | ✅ |
| *has a CI workflow that installs with a frozen lockfile* | ✅ |

### Manual Audit (against `docs/audit.md`)

| Audit ID | Question | Verdict | Proof |
|---|---|---|---|
| AQ1 | *"Is the framework implemented without using any other high-level library/framework like `React`, `Angular`, `Vue` and similar?"* ([audit.md:3](../audit.md)) | ✅ | 3 `tests/compliance.test.js` tests + 1 in `configHygiene.test.js`. Also `package.json` has **no `dependencies` key at all** — asserted by *declares no runtime dependencies at all*. |
| AQ19 | *"+Does the code obey the good practices?"* ([audit.md:51](../audit.md)) | ✅ | Biome clean over 55 files; `bun run policy` is the aggregate gate; CI runs all four steps. |
| AQ20 | Bonus: no-VDOM claim | ✅ | *should not use innerHTML/outerHTML/document.write under `src/`* |

### Gate output

```
$ bun run lint
Checked 55 files in 75ms. No fixes applied.

$ bun run test
 Test Files  25 passed (25)
      Tests  351 passed (351)

$ bun run build
✓ 19 modules transformed.
../../dist/assets/index-BrgeSQVE.css   5.65 kB │ gzip: 1.85 kB
../../dist/assets/index-CtTb4v0q.js   12.25 kB │ gzip: 4.51 kB
✓ built in 220ms
```

## 📦 Artifacts

- **CI workflow**: [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml)
- **Test config**: [`vitest.config.js`](../../vitest.config.js)
- **Vite config (no `test` block)**: [`vite.config.js`](../../vite.config.js)
- **Bun runner caveat**: [`bunfig.toml`](../../bunfig.toml)
- **Compliance tests**: [`tests/compliance.test.js`](../../tests/compliance.test.js)
- **Config-hygiene tests**: [`tests/configHygiene.test.js`](../../tests/configHygiene.test.js)
- **Gate evidence**: [`docs/AUDIT-READINESS.md` §5 G4](../AUDIT-READINESS.md)

---

### Known Limitations

- **`bun test` is still broken** and this PR documents that rather than fixing
  it. `bunfig.toml:8-10` says so explicitly. Fixing it means a preload that
  publishes the full Web API surface the suites use, which is real work and was
  not in scope. Until then, `bun test` is **not** a gate, and two sources still
  say otherwise: **`AGENTS.md`, which names `bun test` three times** (lines 177,
  188 and 210), and **ticket D07's own text**, which read *"Configure `bun
  test` to run all unit and integration tests"* (confirmed with `git show` at
  `03f14c6`, `ff9a81c` and `8503991`; reworded to *"Configure the test
  command…"* in `9efed11`). Note it is **D07**, not C14, that carried the
  `bun test` wording — C14's ticket text said *"Vitest + JSDOM suite
  performing full user flows"*, corrected to happy-dom in the tracker
  (`docs/ticket-tracker.md` §9.1 item 8). Recorded in `docs/ticket-tracker.md`
  §9.1 item 2.
- **`AGENTS.md` is wrong about the test environment.** It says jsdom. The file
  is READ-ONLY for this pass, so the correction lives only in the tracker and in
  `vitest.config.js`'s comment. **This is the most likely thing to mislead the
  next agent or auditor who reads the root instructions first.**
- **The `PROHIBITED_PACKAGES` list is hand-maintained.** A sufficiently obscure
  alias would pass. The list covers the obvious names and their scoped-package
  forms; it is not a semantic analysis of what a dependency does.
- **The comment/string strippers are regex-based and imperfect.** A regex
  literal containing `//` or a quote can confuse the line-comment pass, and a
  template literal's `${...}` body is treated as opaque. The failure mode is a
  *missed* violation, not a phantom one, and `src/` currently contains no such
  constructs. The limitations are documented in the JSDoc at
  `tests/compliance.test.js:97-125`.
- **`configHygiene.test.js` asserts on file *text*, not on resolved
  configuration.** *keeps test configuration out of vite.config.js* is a regex
  over the source. A config assembled programmatically would satisfy it while
  still colliding. Deliberate: the trap this guards against is a literal
  `test:` block.
- **CI has not actually run.** The workflow is committed and structurally
  asserted by a test, but no green run of `.github/workflows/ci.yml` on GitHub
  Actions is recorded in this repository. Local `bun run policy` passes; the
  hosted result is unverified.
- **No coverage thresholds.** The tests prove behaviour, not line coverage. A
  regression that removes an untested branch would not be caught.
- **No Windows or macOS runner.** `ubuntu-latest` only.

### 🚀 Next Steps

- **AGENTS.md correction** — needs an owner with write access to the
  READ-ONLY file. Two factual errors: jsdom, and `bun test`.
- **D13** (Gate G4) — this pipeline is the artifact G4 points at. Local
  `bun run policy` output is pasted in `docs/AUDIT-READINESS.md` §5 G4.
- **Consider `bun test` or delete the claim.** Either teach the preload the full
  Web API surface, or remove every reference so nobody runs it. Leaving a
  documented-broken command in `bunfig.toml` is honest but still a trap.
