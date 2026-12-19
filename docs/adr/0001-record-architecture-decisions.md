# ADR-0001: Record architecture decisions

- Status: Accepted
- Date: 2026-12-19
- Deciders: Filip (+ Claude as advisor)

## Context and problem
Decisions made with AI agents are easily forgotten between sessions, and agents need to
know why the project looks the way it does.

## Considered options
1. **ADRs in the repo (MADR)** - versioned with code, readable by agents.
2. **Notes outside the repo** - get lost, agents cannot see them.

## Decision
Use lightweight MADR records in `docs/adr/`, one decision per file, immutable once accepted.

## Consequences
- Positive: decisions and their reasons survive; agents load them as context.
- Negative: small overhead per decision.
