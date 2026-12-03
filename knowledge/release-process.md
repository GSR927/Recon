---
id: release-process
title: Releasing to production
owner: Arjun Mehta
updated: 2026-10-21
rules:
  - id: REL-2
    statement: Every change needs one approving review before it is merged to main.
    applies_when:
      action: [release, deploy]
    severity: advise
    why: A second pair of eyes catches most regressions before they reach customers.
    how_to_comply: Open a PR and get one approving review before merging.
    questions:
      - Has someone other than you looked at this change yet?

  - id: REL-3
    statement: A release on a Friday needs sign-off from the engineer who is on call before it is merged to main.
    applies_when:
      action: [release, deploy]
      day: [fri]
    severity: needs-approval
    approval:
      from: oncall
    why: Friday releases leave the least time to notice and fix problems, and the on-call engineer is the person who gets paged over the weekend. The sign-off rule was added after the 2026-09-18 incident (ADR-9).
    how_to_comply: 'Ask the on-call engineer in #releases for a written "OK to ship" before you merge. Include what changes, how to roll it back, and which service it touches.'
    questions:
      - Is this fix urgent enough to ship today, or could it safely wait until Monday?
      - If it breaks something this evening, how would you notice, and how would you roll it back?
      - Which service does the change touch, and what is the worst thing that happens if it is wrong?
---

# Releasing to production

## How a release works

Northwind uses trunk-based development. Merging a pull request to `main` triggers CI, and CI **deploys to production automatically**. There is no separate release step and no staging gate, so merging *is* releasing.

Because of that, the checks that matter happen before the merge, not after.

## Rules of the road

- Every change gets one approving review (REL-2).
- A release on a Friday needs the on-call engineer's sign-off before merge (REL-3). See the [[oncall]] page for who that is and how to ask.
- Changes to the billing service have extra requirements. See [[billing-service]].

## Rolling back

Revert the merge commit on `main`. CI deploys the revert in about six minutes. If you are unsure whether to roll back, roll back and investigate afterwards.
