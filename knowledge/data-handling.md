---
id: data-handling
title: Customer data and AI tools
owner: Arjun Mehta
updated: 2026-08-14
rules:
  - id: DATA-1
    statement: Customer data (names, emails, invoices, payment details, support tickets) must never be pasted into an AI tool that is not on the approved list.
    applies_when:
      action: [share-data]
    severity: forbidden
    why: Our customer contracts promise that customer data stays inside systems we control. Pasting it into an unapproved tool counts as a data breach, whatever the intent.
    how_to_comply: 'Use the anonymised sample dataset in #data-help, or ask Arjun for an exception. Recon and the approved assistants may be used with anonymised data only.'
    questions:
      - Could you do this with fake or anonymised data instead?
      - What is the actual question you need answered about the customer data?
---

# Customer data and AI tools

AI assistants are welcome at Northwind. What they are allowed to see is limited.

## Approved for anonymised data only

Recon and the company-licensed assistants. Anything that identifies a real customer has to be removed first.

## Not approved

Any personal account on a public AI service. Do not paste customer data there, even "just this once".

## If you need help with real data

Ask in `#data-help`. Someone can run the query for you or anonymise an extract.
