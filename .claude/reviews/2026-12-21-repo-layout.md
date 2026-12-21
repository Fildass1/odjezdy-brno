# Adversarial review: repo layout and module boundaries

- Date: 2026-12-21
- Range: `main...docs/architecture-map`
- Decision: [ADR-0005](../../docs/adr/0005-repo-layout-and-contracts.md)
- Critic: `adversary` agent (`sonnet`), given only the decision, criteria and diff

## Round 1 - verdict: FIX-THEN-MERGE

| # | Severity | Finding | Status |
|---|---|---|---|
| F1 | major | Plan tasks 6, 9, 10a and 10b would need imports the boundaries forbid (`src/ui/` -> `src/data/`, `src/realtime/` -> `src/data/`). | Fixed in `8302b58`: components declare own props, `useRealtime` gets `refreshBundle` as a parameter. |
| F2 | major | Lint did not stop `contracts/` and `src/engine/` from importing packages, Node modules or root files, although the document said so. | Fixed in `8302b58`: allow-list instead of a list of forbidden names, checked with probe files. |
| F3 | minor | The boundary table did not list `contracts/` for `src/app/`. | Fixed in `8302b58`. |

Found by us before the review: with `<rootDir>/tests/**` in `testMatch`, jest on Windows found no tests inside
`.worktrees/` and still exited with success. Fixed with `roots`, and `passWithNoTests: false` makes an empty run fail.

## Round 2 (scoped to the fixes) - verdict: MERGE

F1-F3 confirmed resolved. New findings, both fixed after round 2 in documents only:

| # | Severity | Finding | Status |
|---|---|---|---|
| N1 | minor | The package ban does not see `require()` and `import()`. | Limit stated in `docs/ARCHITECTURE.md`; folder boundaries do cover both forms. |
| N2 | minor | Task 6 no longer said who starts the first download or where `failed` comes from. | Plan: the hook starts it, `useBundle` returns `updateFailed`. |
