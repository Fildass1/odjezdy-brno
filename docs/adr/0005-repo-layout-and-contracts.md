# ADR-0005: Simple folders with enforced boundaries and explicit contracts

- Status: Accepted
- Date: 2026-12-21
- Deciders: Filip (+ Claude as advisor)

## Context and problem
App code, tests, exploration scripts and AI working documents were mixed at the top level, and
the folder `shared/` did not say that it holds the agreement between the pipeline and the app.
Filip wants clearly separated parts that talk to each other through contracts / interfaces.
The project will stay small.

## Considered options
1. **Simple folders in one package, boundaries checked by lint** - easy to read, no extra tooling;
   the boundary is a lint rule, not a hard wall.
2. **Workspace packages** (`apps/mobile`, `packages/*`) - hard boundaries, but more configuration
   for Metro, Jest and TypeScript; worth it only with a second app or a server.

## Decision
Option 1. `src/` app, `tests/` app tests, `pipeline/` data acquisition with its own tests,
`contracts/` data formats agreed between them, `docs/` architecture, ADRs and specs, `.claude/`
plans, reviews, spikes and mockups. ESLint (`import/no-restricted-paths`) enforces who may import whom.

## Consequences
- Positive: each part can be changed or tested alone; a forbidden import fails CI.
- Negative / trade-offs: data reaches `src/ui/` only through props, so screens pass more of them.
- Negative / trade-offs: the workspace default `docs/plans|reviews` does not apply here; the
  project `CLAUDE.md` overrides it.
- Follow-ups: when `pipeline/` gets its own package, give it the same lint rule towards `src/`.

_Amended 2026-12-21: specs moved from `.claude/specs/` to `docs/specs/`; plans, reviews, spikes and design stay in `.claude/`._
