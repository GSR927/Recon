# Maya's question, from inside Claude Code

Run with `claude -p "I have a fix ready. How do I release on a Friday?" --mcp-config .mcp.json --strict-mcp-config`.
The clock was a Wednesday (2026-12-02), so Recon had to work out *which* Friday from the words alone.

**Host calls:** `mcp__recon__recon_ask` (first with a wrongly named argument, `question`, then correctly with `message`)

**Host reply, built from Recon's response:**

> Under Northwind's release rule (REL-3), a Friday release needs a written "OK to ship" from the on-call engineer, Tomás Silva (@tomas), before you merge. Merging to main deploys straight to production, so the merge is the release.
>
> **Why the rule exists:** a late-Friday billing change on 2026-09-18 (ADR-9) double-charged about 300 customers, and nobody noticed until Monday. Urgent fixes are still allowed. The rule requires sign-off but doesn't ban Friday releases.
>
> **Questions to answer first**
> 1. Which service does the fix touch? If it's billing-service, you also need a billing owner review and a feature flag.
> 2. What is the customer impact if the fix waits until Monday? Is anyone affected right now?
> 3. If the fix goes wrong, could you spot it quickly, or could it fail silently, as the scheduled invoice runs can?
> 4. Is the fix a single, clean commit that can be reverted on main?
>
> **Steps**
> 1. Open a PR and get one approving review (REL-2).
> 2. Post in #releases asking Tomás for a written "OK to ship". Say what changes, how to roll back, and which service it touches.
> 3. Wait for his written OK before you merge.
> 4. If it touches billing-service, also get the billing owner's review and ship it behind a feature flag (BIL-1).
>
> **Message you can post**
> > Hi @tomas, I'd like an "OK to ship" for a Friday release: [what the fix changes] in [service]. Rollback: revert the merge commit on main, and CI redeploys the revert in about six minutes.

Notes: the host paraphrased and slightly reorganised Recon's reply (it added a fourth question). It gave no how-to-merge instructions. This is the limit of an advisory MCP tool; see "What this does not do" in the README.
