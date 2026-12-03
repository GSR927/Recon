---
id: billing-service
title: Billing service
owner: Dana Okafor
updated: 2026-10-05
rules:
  - id: BIL-1
    statement: Changes to billing-service need a review from the billing owner and must ship behind a feature flag.
    applies_when:
      action: [release, deploy, db-migration]
      service: [billing, billing-service]
    severity: needs-approval
    approval:
      from: "Dana Okafor"
    why: Billing errors reach customers' invoices directly and take days of manual correction. "Zero billing incidents" is a company goal this quarter (see [[goals]]).
    how_to_comply: Request review from Dana Okafor, put the change behind a flag, and turn the flag on for internal accounts first.
    questions:
      - Can the change be switched off without a deploy if the invoices look wrong?
      - Which customers or invoices could be affected if it misbehaves?
---

# Billing service

The billing service generates invoices, applies usage charges and talks to the payment provider. It is the part of Northwind that customers notice most when it goes wrong.

## Why it gets extra care

- It touches money directly. A wrong invoice means manual correction for the finance team.
- Failures are often silent. Invoices generate on a schedule, so a bad change can sit unnoticed until the next run.
- The incident on 2026-09-18 started here (see [[decisions]]).

## Working on it

Ask Dana Okafor for review early. Use the `billing.*` feature flags for anything that changes how amounts are calculated.
