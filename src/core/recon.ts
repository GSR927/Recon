import { randomUUID } from "node:crypto";
import { AuditLog } from "./audit.js";
import { gatherFacts } from "./facts.js";
import { extractIntent } from "./intent.js";
import { Knowledge } from "./knowledge.js";
import { selectLLM, type LLM } from "./llm.js";
import { decide } from "./policy.js";
import { respond } from "./respond.js";
import { evaluateRules } from "./rules.js";
import type { AskInput, ReconResult, Step } from "./types.js";

export interface Recon {
  kn: Knowledge;
  audit: AuditLog;
  llm: LLM | null;
  ask(input: AskInput): Promise<ReconResult>;
}

export function createRecon(opts: { kn?: Knowledge; audit?: AuditLog; llm?: LLM | null; now?: () => Date } = {}): Recon {
  const kn = opts.kn ?? new Knowledge();
  const audit = opts.audit ?? new AuditLog();
  const llm = opts.llm === undefined ? selectLLM() : opts.llm;
  const clock = opts.now ?? (() => (process.env.RECON_NOW ? new Date(process.env.RECON_NOW) : new Date()));

  async function ask(input: AskInput): Promise<ReconResult> {
    const t0 = Date.now();
    const steps: Step[] = [];
    const time = async <T>(name: string, fn: () => Promise<T> | T, summarise: (v: T) => string, detail?: (v: T) => unknown): Promise<T> => {
      const s = Date.now();
      const v = await fn();
      steps.push({ name, ms: Date.now() - s, summary: summarise(v), detail: detail?.(v) });
      return v;
    };

    // 1. Understand: what is this person trying to do?
    const { intent, note } = await time(
      "Understand the request",
      () => extractIntent(llm, input.message, input.context),
      (v) => `action "${v.intent.action}"${v.intent.service ? `, service "${v.intent.service}"` : ""}${v.note ? ` (${v.note})` : ""}`,
    );

    // 2. Gather facts the person didn't type: the clock, the on-call rota.
    const facts = await time(
      "Gather facts",
      () => gatherFacts(kn, intent, input.context, clock()),
      (f) => `today is ${f.today}; on call: ${f.oncall ? f.oncall.name : "unknown"}`,
    );

    // 3. Evaluate the authored rules against those facts (no model).
    const evaluations = await time(
      "Check Northwind rules",
      () => evaluateRules(kn, intent, facts),
      (ev) => {
        const t = ev.filter((e) => e.triggered);
        return t.length ? `${t.map((e) => e.rule_id).join(", ")} apply${t.length === 1 ? "s" : ""}` : "no rule applies";
      },
    );

    // 4. Retrieve context pages: those behind triggered rules first, then the best text matches.
    const retrieved = await time(
      "Find relevant pages",
      () => {
        const forced = [...new Set(evaluations.filter((e) => e.triggered || e.possible).map((e) => e.page_id))];
        const found = kn.search(`${input.message} ${intent.summary}`, 3);
        const ids = [...forced, ...found.map((f) => f.page_id)].filter((id, i, a) => a.indexOf(id) === i).slice(0, 4);
        return ids.map((id) => ({ page_id: id, title: kn.page(id)!.title, score: found.find((f) => f.page_id === id)?.score ?? 0 }));
      },
      (r) => r.map((p) => p.title).join(", ") || "none",
    );

    // 5. Decide what Recon does. Code, from authored rules only.
    // (The model's own concerns are not known yet; they can only lift "allow" to "nudge" afterwards.)
    let { decision, reason, rule_ids } = decide(evaluations, []);
    steps.push({ name: "Decide", ms: 0, summary: `${decision}: ${reason}`, detail: { rule_ids } });

    // 6. Respond within that decision, and check the output before releasing it.
    const out = await time(
      "Respond and check",
      () => respond({ kn, llm, input, intent, facts, evals: evaluations, retrieved, decision }),
      (o) => `${o.used_fallback ? "authored template" : "model reply"}; ${o.checks.filter((c) => c.ok).length}/${o.checks.length} checks passed`,
    );
    if (decision === "allow" && out.concerns.some((c) => c.verified)) {
      decision = "nudge";
      reason = "No rule applies, but the model found a conflict and quoted the page; Recon verified the quote, so it adds a heads-up.";
      steps.push({ name: "Decide (revised)", ms: 0, summary: `nudge: ${reason}` });
    }
    if (out.notes.length) steps.push({ name: "Notes", ms: 0, summary: out.notes.join(" | ") });
    if (note) out.notes.unshift(note);

    const result: ReconResult = {
      id: randomUUID(),
      ts: new Date().toISOString(),
      user: input.user ?? process.env.RECON_USER ?? "anonymous",
      request: input.message,
      context: input.context,
      intent,
      facts,
      retrieved,
      evaluations,
      concerns: out.concerns,
      decision,
      decision_reason: reason,
      response: out.text,
      checks: out.checks,
      used_fallback: out.used_fallback,
      attempts: out.attempts,
      provider: llm?.name ?? "none (deterministic only)",
      steps,
      total_ms: Date.now() - t0,
    };
    audit.append(result);
    return result;
  }

  return { kn, audit, llm, ask };
}
