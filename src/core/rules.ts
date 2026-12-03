import type { Knowledge } from "./knowledge.js";
import type { Facts, Intent, Rule, RuleEval } from "./types.js";

const DAY_NAMES: Record<string, string> = { mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" };

/**
 * Deterministic rule evaluation. No model involved: whether a rule applies, and
 * whether it has been satisfied, is a question of facts, so code answers it.
 */
export function evaluateRules(kn: Knowledge, intent: Intent, facts: Facts): RuleEval[] {
  return kn.allRules().map(({ rule, page }) => {
    const reasons: string[] = [];
    let triggered = true;
    let possible = false;
    const w = rule.applies_when;

    if (w.action) {
      if (w.action.includes(intent.action)) reasons.push(`the request is a "${intent.action}"`);
      else triggered = false;
    }
    if (triggered && w.day) {
      const hit = w.day.filter((d) => facts.days_in_play.includes(d));
      if (hit.length) {
        reasons.push(
          ...hit.map((d) =>
            intent.days_mentioned.includes(d) ? `${DAY_NAMES[d]} was mentioned in the request` : `today is ${DAY_NAMES[d]}`,
          ),
        );
      } else triggered = false;
    }
    if (triggered && w.service) {
      const svc = facts.service?.toLowerCase();
      if (!svc) {
        // Everything else matches but we cannot tell: surface it as a question, don't act on it.
        triggered = false;
        possible = true;
        reasons.push(`applies if the change touches ${w.service[0]}, which was not stated`);
      } else if (w.service.some((s) => s.toLowerCase() === svc || svc.includes(s.toLowerCase()))) {
        reasons.push(`the change touches ${svc}`);
      } else triggered = false;
    }

    const satisfied = triggered && isSatisfied(rule, facts, reasons);
    return {
      rule_id: rule.id,
      page_id: page.id,
      statement: rule.statement,
      severity: rule.severity,
      triggered,
      possible,
      satisfied,
      reasons: triggered || possible ? reasons : [],
    };
  });
}

function isSatisfied(rule: Rule, facts: Facts, reasons: string[]): boolean {
  if (!rule.approval) return false;
  const required = rule.approval.from === "oncall" ? facts.oncall?.name : rule.approval.from;
  if (!required) {
    reasons.push("the approver could not be determined");
    return false;
  }
  if (!facts.approved_by) {
    reasons.push(`no sign-off from ${required} on record`);
    return false;
  }
  // "Priya Nair and Dana Okafor" or "Priya, Dana": any one of the named people can be the approver.
  const names = facts.approved_by.split(/\s*(?:,|&|\band\b)\s*/i).filter(Boolean);
  const match = names.find((n) => sameAs(n, required) || (rule.approval!.from === "oncall" && facts.oncall && sameAs(n, facts.oncall.handle)));
  if (match) {
    reasons.push(`sign-off from ${required} is on record`);
    return true;
  }
  reasons.push(`sign-off came from ${facts.approved_by}, but the rule needs ${required}`);
  return false;
}

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/^@/, "").trim().toLowerCase();
function sameAs(a: string, b: string): boolean {
  const x = norm(a);
  const y = norm(b);
  return x === y || y.split(/\s+/).includes(x) || x.split(/\s+/).includes(y);
}
