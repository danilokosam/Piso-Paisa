# 0001. Record architecture decisions

- **Status:** Accepted
- **Date:** 2026-12-04

## Context

The project is small, but it is expected to change hands and grow (new data store, new
features, new contributors). Without a written record, the reasons behind choices like
"why is filtering done in the browser?" get lost, and decisions get re-litigated.

## Decision

We will record every architecturally significant decision as an ADR in `docs/adr/`, using
Michael Nygard's format (Context, Decision, Consequences), plus an "Alternatives considered"
section.

## Consequences

- New contributors can understand the _why_, not just the _what_.
- Small overhead per decision. Accepted ADRs are never edited; they are superseded.
