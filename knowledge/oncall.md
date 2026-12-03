---
id: oncall
title: On-call rotation and sign-offs
owner: Priya Nair
updated: 2026-11-02
timezone: Europe/London
rotation:
  - { from: "2026-11-09", name: "Dana Okafor", handle: "@dana" }
  - { from: "2026-11-16", name: "Lena Fischer", handle: "@lena" }
  - { from: "2026-11-23", name: "Priya Nair", handle: "@priya" }
  - { from: "2026-11-30", name: "Tomás Silva", handle: "@tomas" }
  - { from: "2026-12-07", name: "Dana Okafor", handle: "@dana" }
  - { from: "2026-12-14", name: "Lena Fischer", handle: "@lena" }
  - { from: "2026-12-21", name: "Priya Nair", handle: "@priya" }
rules: []
---

# On-call rotation and sign-offs

One engineer is on call each week. The week starts on Monday at 09:00 and ends the following Monday. The current rotation is in the table above.

## What on-call does

- Gets paged for production incidents, including at weekends.
- Signs off on Friday releases (see [[release-process]]).
- Decides whether an incident needs the whole team.

## How to ask for a sign-off

1. Post in `#releases`, tag the on-call engineer, and say what is changing, which service it touches, and how to roll it back.
2. Wait for an explicit reply such as "OK to ship". A thumbs-up emoji is fine, silence is not.
3. Link the reply in your PR description, then merge.

If the on-call engineer is unreachable for 30 minutes, ask Arjun. If nobody answers, the release waits until Monday.
