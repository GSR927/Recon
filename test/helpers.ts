import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AuditLog } from "../src/core/audit.js";
import type { JsonRequest, LLM } from "../src/core/llm.js";
import { createRecon } from "../src/core/recon.js";

export const FRIDAY_3PM = new Date("2026-11-27T15:10:00Z"); // Friday; Priya Nair is on call
export const TUESDAY = new Date("2026-12-01T10:00:00Z"); // Tuesday; Tomás Silva is on call

/** A model whose replies the test controls. `reply(label, call)` returns the raw object for that structured call. */
export function scripted(reply: (label: string, call: number) => unknown): LLM & { calls: string[] } {
  const calls: string[] = [];
  return {
    name: "scripted",
    calls,
    async json<T>(req: JsonRequest<T>): Promise<T> {
      calls.push(req.label);
      const out = reply(req.label, calls.filter((c) => c === req.label).length);
      if (out instanceof Error) throw out;
      return req.schema.parse(out);
    },
  };
}

export function reconWith(opts: { llm?: LLM | null; now?: Date } = {}) {
  const audit = new AuditLog(join(mkdtempSync(join(tmpdir(), "recon-test-")), "audit.jsonl"));
  return createRecon({ llm: opts.llm ?? null, audit, now: () => opts.now ?? FRIDAY_3PM });
}

export const goodIntervention = (over: Record<string, unknown> = {}) => ({
  headline: "REL-3: a Friday release needs sign-off from Priya Nair (@priya), who is on call.",
  why: "Friday releases leave the least time to notice problems.",
  questions: ["Could this wait until Monday?", "How would you notice if it broke tonight?"],
  next_steps: ["Ask Priya Nair (@priya) in #releases for a written OK to ship."],
  draft_message: "Hi @priya, OK to ship?",
  cites: ["REL-3"],
  ...over,
});
