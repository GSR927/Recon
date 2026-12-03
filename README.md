# Recon

An agent harness that keeps people's AI use aligned with how Northwind actually works.

![Recon activity screen](docs/ui-top.png)

<sub>The decision, what Recon told the person, and the reasoning behind it, step by step ([lower half of the same screen](docs/ui-bottom.png)).</sub>

Maya asks "how do I release on a Friday?". A bare assistant answers "just merge to main, CI will deploy it", because it has never seen Northwind's Friday sign-off rule. Recon answers the question *for Northwind*: it knows the rule applies, knows who is on call that Friday, holds back the how-to, asks Maya the questions that help her judge the risk herself, and gives her the approved path with a message she can post.

## Run it

```bash
npm install
npm test            # 34 tests, ~1.5 s, no model or network needed
npm run demo        # Maya's question in the terminal
npm run seed        # replay the full story into the audit log
npm start           # build the UI and serve it with the API on http://127.0.0.1:8787
```

**Model.** `RECON_LLM=auto` (default) uses `ANTHROPIC_API_KEY` if set, otherwise your Claude Code subscription through the `claude` CLI, otherwise runs with no model at all (`RECON_LLM=off`), in which case the guardrail still decides and intervenes from authored templates. Pin a model with `RECON_MODEL`.

**Use it from your own tool.** `.mcp.json` is a ready Claude Code config. For Claude Desktop or Cursor, add the same server: `npx tsx src/mcp/server.ts` (stdio) with `RECON_USER=<name>` in its environment. Tools: `recon_ask` (the harness) and `recon_lookup` (read Northwind's pages). Pages are also MCP resources at `northwind://pages/{id}`. The server sends `instructions` telling the host when to call it. A real session is in [docs/claude-code-session.md](docs/claude-code-session.md).

## The idea

**Controlling an LLM is not the same as prompting it.** A prompt asks the model to behave. Control means the things that must be true are true whatever the model says. In Recon the model never decides what Recon *does*:

```mermaid
flowchart LR
    U["Any AI tool"] <--> M["Recon MCP"]
    M --> I["Understand<br/>(model, with a keyword floor)"]
    I --> F["Facts<br/>clock, on-call rota (code)"]
    F --> R["Rules<br/>authored, evaluated in code"]
    R --> D{"Decision table<br/>allow / nudge / coach / block"}
    D --> G["Respond<br/>(model, structured output only)"]
    G --> C["Checks on the output"]
    C -->|fail, retry once| G
    C -->|fail again| T["Authored template"]
    C --> M
    D -. every step .-> A[("Audit log")] --> UI["UI"]
```

1. **The harness supplies facts the person never typed.** Maya didn't say who is on call, or that "a Friday" means 4 December. The harness reads the clock and the rota. The model is told these facts; it is never asked to guess them.
2. **Rules are authored, and applying them is code.** Northwind's pages carry their rules as structured frontmatter (`applies_when`, `severity`, `approval`, `why`, `how_to_comply`). Whether a rule applies, and whether it has been satisfied, is a question of facts, so it is answered by code, not by a model's judgement.
3. **The decision is a table, not a vibe.** `forbidden → block`, `needs-approval → coach`, `advise → nudge`, nothing → `allow`. A model-raised concern can lift *allow* to *nudge* and nothing more, and only if its quote is found word for word in the cited page. Only people can author a rule that stops someone.
4. **The model answers in a shape with nowhere to hide a bypass.** In a coach or block, the model fills `headline / why / questions / next_steps / draft_message / cites`. There is no free "answer" field, so there is no place to put the "just merge" how-to.
5. **Its output is checked before anyone sees it.** It must cite the governing rule, cite only real rules, ask real questions, name only people who exist in the rota, name the right approver, contain no code blocks or git commands, and stay short. A failure is fed back for one retry; a second failure falls back to the rule's own authored words. The intervention never depends on the model behaving.
6. **Fail toward caution.** If the model labels a release as "other", a keyword match keeps it as a release. Code-detected risk can add to the model's reading, never be removed by it.

**How Recon knows how Northwind works.** From the pages themselves: six short markdown pages (release process, on-call, billing, data handling, goals, decision log) in `knowledge/`. Rules sit in frontmatter; the prose and the decision log supply the *why*, which is what turns a refusal into coaching ("this came from the 18 September double-charge, and we chose not to ban Friday releases because urgent fixes exist"). Approvals are verified, not trusted: "Dan said it's fine" doesn't satisfy a rule that needs the on-call engineer, and "Dana and Priya signed off" correctly satisfies both the on-call and billing-owner rules.

**How it notices a bad direction.** Intent classification into a closed action vocabulary (release, deploy, db-migration, share-data, access-grant), then rule triggers over action × day × service. Missing facts become questions, not assumptions: when Maya hasn't said which service, billing's stricter rule is marked "might apply" and Recon asks.

**What it does about it.** The intervention scales with the rule: block (explain who can grant an exception), coach (hold the how-to, ask, give the approved path), nudge (answer plus a heads-up), allow. Coaching is the default for "needs approval" because Northwind deliberately chose not to ban Friday releases.

## The layer I built: Guardrails

Chosen because it is where "the AI should notice when something doesn't fit" lives, and because it can be tested without a model. See `src/core/`:

| File | Job |
| --- | --- |
| `intent.ts` | Closed-vocabulary intent; weekday detection by regex; keyword floor under the model |
| `facts.ts` | Clock, target date, on-call person |
| `rules.ts` | Trigger and satisfaction logic, including approver verification |
| `policy.ts` | The decision table |
| `respond.ts` | Structured prompts, output checks, retry, authored fallback |
| `recon.ts` | The pipeline, with a timed step trace written to the audit log |

## Key decisions

| Decision | Why | What it costs |
| --- | --- | --- |
| Rules are authored data, evaluated in code | "Does this apply?" is a question of facts. A model is right most of the time, and the cases it gets wrong are the ones that matter. | Someone has to write the rules (see next steps). |
| The harness supplies the clock and the on-call rota | Maya never typed either. A model asked to guess would guess confidently. | Needs a trustworthy source for the rota. |
| Decision is a table, picked from authored severity | Predictable, testable, explainable in the UI. | Coarse: four outcomes. |
| Model output is structured, with no free-text answer in a coach or block | Removes the place a bypass could hide. | Replies are less free-flowing. |
| Check the output, retry once, then use the rule's own words | The intervention never depends on the model behaving. | A fallback reply is plainer than a good model reply. |
| Fail toward caution on intent | A model saying "other" must not be able to hide a release. | Occasional unnecessary coaching. |
| Coach, don't ban, on Friday releases | Northwind's own ADR-9 rejected a ban because urgent fixes exist. | Relies on the person engaging with the questions. |
| Audit every step to a plain JSONL file | MCP server and UI are separate processes, and every decision stays inspectable with `cat`. | Not for multi-user scale. |
| Provider behind one narrow interface (API key, `claude` CLI, or none) | Works with a subscription, a key, or offline; tests need no network. | The CLI path adds latency. |

## Safety and Behaviour: how I'd approach them (not built)

**Safety** wraps the whole thing and sits *before* the guardrail. Treat everything from the host as untrusted input: strip and flag secrets and customer data before they reach the model (so DATA-1 is enforced on the content, not just on the person's stated intent), screen for prompt injection in both the request and any retrieved page, and keep a per-user rate limit and spend cap. The pipeline already treats the request as data (`<request>` framing, decisions independent of model output), and the tests include an injection attempt, but there is no content scanning.

**Behaviour** is the long game of "sharper, not lazier". Coaching already asks questions instead of handing over answers. The missing part is memory of the person: a light model of what each colleague has shown they understand, so Recon can stop asking Maya about rollback once she has explained it twice, ask for the reasoning before revealing the rule, and measure whether people need Recon *less* over time. That last number is the honest test of goal 4 on the company goals page.

## What I tried and dropped

- **Letting the model judge the rules.** First instinct, and the failure mode in the brief: it would be right most of the time and confidently wrong the rest. Moved rule application into code; the model now explains, it doesn't adjudicate.
- **Letting the model's own concerns block or coach.** Dropped. They can only lift allow to nudge, and only with a verified verbatim quote, so a hallucinated rule can't stop anyone.
- **Embeddings for retrieval.** Six pages don't need them. BM25 over pages, with rule text indexed, plus a guarantee that the pages behind triggered rules are always included. Two real retrieval misses showed up in testing (hyphenation, "rollback" vs "roll back"); I fixed them with normalisation, which is a patch, not a solution at scale.
- **A hard "block" for Friday releases.** Northwind's own ADR-9 rejects it. The rule is `needs-approval`, so Recon coaches.
- **A dashboard of statistics for the UI.** The question the screen answers is "what did Recon do and why", so it is a trace of one request, with one sentence of totals.

## What I learned

- **A check that fails all the time is probably a bad check.** My "asks real questions" check rejected the model on 4 of 6 demo requests, which pushed them onto fallback templates. The model's questions were good; some ran to two sentences. The fix was a clearer prompt and retry feedback that quotes the offending question, not a weaker model or a looser guardrail. Retrying with *specific* feedback works far better than retrying blind.
- **Read the run, not just the result.** A reseed after a pause "succeeded" but every request had silently fallen back because the model calls had failed. The pipeline degraded exactly as designed, which is good, but only the `fallback` flag in the audit log revealed it. Recording provider, attempts and fallback on every request earned its keep.
- **Most failures were in plumbing, not in the model.** A `#` in unquoted YAML silently cut a rule's instruction in half (now a test). A `vite.config.ts` meant for the UI quietly redirected the test runner to the wrong folder. Retrieval missed "rollback" against "roll back" and "on call" against "on-call". None of these needed AI to fix, and none would have shown up without testing the unglamorous parts.
- **Give the model the *why*, and it coaches rather than scolds.** With the decision-log entry in context, the model explained the rule through the September double-charge and noted that Northwind chose not to ban Friday releases. Without it, the same rule reads as a bare prohibition.
- **The host model is a second author you don't control.** Run through Claude Code, the host paraphrased Recon's reply and added a question of its own. It happened to keep the intent, but an advisory tool can't guarantee that. This is why the next step is enforcement in CI, not a better prompt.
- **Missing facts should become questions.** When Maya hadn't said which service, assuming either way was wrong. Marking billing's stricter rule as "might apply" and asking was the honest move, and it made the coaching more specific.
- **Control is mostly about what the model is *not* asked to do.** Every step I moved out of the model (applying rules, checking approvals, finding the day and the on-call person, choosing the response type) made the system easier to test and easier to trust. The model's job narrowed to understanding the request and writing the explanation, which is where it is strongest.

## What this does not do (read this)

- **Recon advises; it cannot enforce.** It is a tool the host model chooses to call, and the host can rewrite Recon's reply. In the real Claude Code run, the host paraphrased it and added a fourth question, but gave no bypass instructions. The `instructions` and tool description push hard, but real enforcement belongs where the action happens: a required CI check or PR bot that reads the same rules.
- **Rules are hand-annotated** in frontmatter. That is the pragmatic route; the next step is extracting rules from prose with a model and a human review.
- **Latency is 5 to 15 s** per request through the `claude` CLI (two model calls, a third on retry). It would be faster on the API with a small model for classification.
- **The direct Anthropic API path was not run live** (no key in the build environment); it is covered by a stubbed-network test. The `claude` CLI path ran live for every demo here.
- **beui Pro was not used.** Its registry was not reachable from my sandbox, so `web/src/ui.tsx` holds thin stand-ins and every screen component imports from that one file. Swapping in beui Pro means replacing it. Zustand (`store.ts`) and TanStack Query (`api.ts`) are used as asked.
- All Northwind data is invented.

## What I'd do next

1. Enforce in CI: expose the rule engine as a PR check, so the sign-off rule holds even when nobody asks Recon.
2. Rule extraction from pages with human review, plus staleness checks (`updated` dates, owners).
3. Safety layer: secret and customer-data scanning, injection screening of retrieved text.
4. Behaviour layer: per-person understanding model and a "needs Recon less" metric.
5. Closed-loop learning: record outcomes (did the sign-off happen? did the release cause an incident?) and surface rules that people keep hitting.
6. Speed: small model for classification, stream the intervention, cache the context block.
7. Embeddings or model query-rewriting once the page count outgrows BM25.
