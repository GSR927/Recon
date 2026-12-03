---
id: decisions
title: Decision log
owner: Arjun Mehta
updated: 2026-10-02
rules: []
---

# Decision log

## ADR-4 (2026-03-12): Trunk-based development with automatic deploys

Merging to `main` deploys to production. We removed the staging gate because it was slow and rarely caught anything. The cost is that the checks before the merge matter more.

## ADR-7 (2026-06-20): One approving review on every change

Reviews are cheap and catch real problems. One reviewer is enough, and more than one slows us down without catching more.

## ADR-9 (2026-10-02): Friday releases need on-call sign-off

On Friday 2026-09-18 a change to the billing service was merged late in the afternoon. It double-charged about 300 customers and nobody noticed until Monday. We kept trunk-based development but decided that a Friday release needs the on-call engineer's sign-off first. We considered banning Friday releases outright and decided against it, because urgent fixes sometimes cannot wait.
