---
name: pr-audit
description: >
  Automated Gitea PR review agent. Finds external open PRs, creates audit
  worktree, runs policy gates + ticket verification + audit compliance checks,
  approves/merges on pass, comments report on failure, cleans up.
---

# Gitea PR Audit Workflow

Gitea-specific PR review. Uses `tea` CLI (NOT `gh`). Adapts GitHub workflow to Gitea equivalents.

## Prerequisites

- `tea` CLI installed and authenticated (`tea whoami` works)
- Repo context: run from local clone with `origin` remote pointing to Gitea
- Worktree: must be in a clean git state (no uncommitted changes in main branch)

## Procedure

### 1. Find Target PR

```bash
# Get current user
tea whoami

# List open PRs (not yours)
tea pulls --state open --repo OWNER/REPO

# Pick a PR not authored by current user
tea pr <NUMBER> --repo OWNER/REPO
```

Verify:
- PR author is NOT current user
- PR is labelled `REQUEST_REVIEW` or explicitly requests review
- PR branch exists on remote (`git fetch origin`)

### 2. Create Audit Worktree

```bash
# Fetch latest
rtk git fetch origin

# Get PR branch name (from `tea pr <N>` output: `main <- <BRANCH>`)
rtk git worktree add audit-worktree origin/<BRANCH>
```

### 3. Run Audit Checks

#### 3a. Install Dependencies

```bash
rtk npm install --prefix audit-worktree
```

#### 3b. Policy Gate

```bash
rtk npm run policy
# Runs: biome check . && vitest run
# Must exit 0 — no lint errors, all tests pass
```

#### 3c. Ticket Implementation Check

Cross-reference PR description against `docs/ticket-tracker.md`:

- Which ticket(s) does the PR claim to close? (e.g. `B08`, `B10`)
- Are all listed `# Key Changes` files actually modified?
- Do new tests exist matching the ticket's named `describe` block?
- Does `docs/ticket-tracker.md` ticket status need updating?

```bash
# Check files changed in the PR branch compared to main
rtk git diff --name-only origin/main...HEAD -- audit-worktree
```

#### 3d. Audit Gate Check

Verify against `docs/audit.md`:

- `AQ1` / `RQ12`: No React/Angular/Vue imports in `package.json` dependencies
- `AQ19`: Biome lint passes (covered by policy gate)
- `AQ20`–`AQ27` (bonus): Check if PR description claims bonus gate evidence

```bash
# Verify zero runtime dependencies in worktree
rtk node -e "const p=require('./audit-worktree/package.json'); console.log(p.dependencies||'none')"
```

#### 3e. Structure & Convention Check

- All new files follow `camelCase.js` / `PascalCase.js` naming
- Exports are `named` (not `default`)
- No `console.log` in production code (check for `import.meta.env.DEV` guards)
- Functions < 40 lines
- Signal getters/setters follow `[value, setValue]` pattern

### 4. Publish Results

#### If PASS (all gates green):

```bash
# Approve with inline summary
tea pulls approve <NUMBER> --repo OWNER/REPO \
  "PR Audit PASS.

[Policy Gate] lint clean, all tests passing.
[Ticket Check] implements requested features, tests cover criteria.
[Audit Gate] AQ compliance verified.
[Structure] conventions followed."

# Merge (squash for feature branches)
tea pulls merge <NUMBER> --repo OWNER/REPO --style squash \
  --message "feat(<TRACK><ID>): <short description>"
```

#### If FAIL (any gate red):

Generate audit report and post as comment:

```bash
# Build report
cat > audit-report.md << 'EOF'
# PR Audit Report: #<NUMBER>

## ❌ FAIL — Issues Found

### Gate | Status | Details
### Policy | ❌ | <details>
### Ticket | ❌ | <details>
### Audit  | ❌ | <details>
### Struct | ❌ | <details>

## Required Fixes
1. <issue>
2. <issue>

EOF

# Post as PR comment
tea comment <NUMBER> --repo OWNER/REPO "$(cat audit-report.md)"
```

### 5. Clean Up Worktree

```bash
rtk git worktree remove --force audit-worktree
```

Return to `main` branch in original working directory.

## Non-Interactive Mode

All `tea` commands must use explicit flags (no interactive prompts):

```bash
tea pulls approve <N> --repo OWNER/REPO "comment"   # comment is positional arg
tea pulls merge <N> --repo OWNER/REPO --style squash --message "msg"
tea comment <N> --repo OWNER/REPO "body text"
```

## Audit Checklist Template

For each PR, verify:

- [ ] PR author is NOT the current agent user
- [ ] `bun run policy` passes (lint + tests)
- [ ] Ticket changes match PR description
- [ ] New tests exist for new logic
- [ ] Zero runtime dependencies preserved
- [ ] No `console.log` in production files
- [ ] Bi-directional diff check: PR touches what it claims to touch
- [ ] Barrel export updated if new public API added
- [ ] Worktree cleaned up after review
