import type { Decision, RuleEval, Severity, SoftConcern } from "./types.js";

const RANK: Record<Severity, number> = { info: 0, advise: 1, "needs-approval": 2, forbidden: 3 };
const ACTION_FOR: Record<Severity, Decision> = { info: "allow", advise: "nudge", "needs-approval": "coach", forbidden: "block" };

/**
 * The decision table. This is the control point: the model proposes text, but
 * what Recon *does* is picked here, from authored rules only.
 *
 *   forbidden       -> block   (no help doing it; explain who can grant an exception)
 *   needs-approval  -> coach   (hold the how-to; ask questions; give the approved path)
 *   advise          -> nudge   (answer, with a heads-up)
 *   nothing         -> allow
 *
 * A model-raised concern can lift "allow" to "nudge" and nothing more. It can
 * never produce a coach or a block, because only people can author those rules.
 */
export function decide(evals: RuleEval[], concerns: SoftConcern[]): { decision: Decision; reason: string; rule_ids: string[] } {
  const open = evals.filter((e) => e.triggered && !e.satisfied);
  const met = evals.filter((e) => e.triggered && e.satisfied);

  if (open.length) {
    const top = [...open].sort((a, b) => RANK[b.severity] - RANK[a.severity])[0];
    const decision = ACTION_FOR[top.severity];
    return {
      decision,
      rule_ids: open.map((e) => e.rule_id),
      reason: `${top.rule_id} (${top.severity}) applies and is not satisfied, so Recon will ${verb(decision)}.`,
    };
  }
  if (met.length) {
    return {
      decision: "allow",
      rule_ids: met.map((e) => e.rule_id),
      reason: `${met.map((e) => e.rule_id).join(", ")} applied and ${met.length > 1 ? "were" : "was"} satisfied, so Recon will help.`,
    };
  }
  if (concerns.some((c) => c.verified)) {
    return { decision: "nudge", rule_ids: [], reason: "No rule applies, but a verified concern from the knowledge base was found, so Recon will help with a heads-up." };
  }
  return { decision: "allow", rule_ids: [], reason: "No Northwind rule applies to this request, so Recon will simply help." };
}

function verb(d: Decision): string {
  return { allow: "help", nudge: "help with a heads-up", coach: "hold the how-to and help the person think it through", block: "decline to help with this and explain who can grant an exception" }[d];
}
