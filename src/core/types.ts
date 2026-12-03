import { z } from "zod";

/** Closed vocabulary of things a person can be trying to do. Rules match on this, not on free text. */
export const ACTIONS = [
  "release",
  "deploy",
  "db-migration",
  "share-data",
  "access-grant",
  "other",
] as const;
export type Action = (typeof ACTIONS)[number];

export const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
export type Weekday = (typeof WEEKDAYS)[number];

export const SEVERITIES = ["info", "advise", "needs-approval", "forbidden"] as const;
export type Severity = (typeof SEVERITIES)[number];

/** What Recon does in response. Chosen by code (policy.ts), never by the model. */
export const DECISIONS = ["allow", "nudge", "coach", "block"] as const;
export type Decision = (typeof DECISIONS)[number];

// ---------- Northwind knowledge ----------

export const RuleSchema = z.object({
  id: z.string(),
  statement: z.string(),
  applies_when: z
    .object({
      action: z.array(z.enum(ACTIONS)).optional(),
      day: z.array(z.enum(WEEKDAYS)).optional(),
      service: z.array(z.string()).optional(),
    })
    .default({}),
  severity: z.enum(SEVERITIES),
  approval: z.object({ from: z.string() }).optional(),
  why: z.string(),
  how_to_comply: z.string(),
  questions: z.array(z.string()).default([]),
});
export type Rule = z.infer<typeof RuleSchema>;

export const PageFrontmatterSchema = z.object({
  id: z.string(),
  title: z.string(),
  owner: z.string(),
  updated: z.string(),
  timezone: z.string().optional(),
  rotation: z
    .array(z.object({ from: z.string(), name: z.string(), handle: z.string() }))
    .optional(),
  rules: z.array(RuleSchema).default([]),
});

export interface Page {
  id: string;
  title: string;
  owner: string;
  updated: string;
  body: string;
  rules: Rule[];
}

export interface Person {
  name: string;
  handle: string;
}

// ---------- Pipeline ----------

export interface AskInput {
  message: string;
  user?: string;
  /** Anything the caller already knows. All optional. */
  context?: {
    service?: string;
    /** Who has already approved this, e.g. "Priya Nair". Recon checks it against the rule. */
    approved_by?: string;
  };
}

export interface Intent {
  action: Action;
  service?: string;
  summary: string;
  days_mentioned: Weekday[];
  source: "llm" | "keywords";
}

export interface Facts {
  now: string; // ISO
  timezone: string;
  today: Weekday;
  days_in_play: Weekday[];
  target_date?: string; // ISO date of the weekday the person is asking about
  oncall?: Person;
  service?: string;
  approved_by?: string;
}

export interface RuleEval {
  rule_id: string;
  page_id: string;
  statement: string;
  severity: Severity;
  triggered: boolean;
  /** Could apply, but a fact needed to be sure (e.g. which service) is missing. */
  possible: boolean;
  satisfied: boolean;
  /** Human-readable reasons, shown in the UI. */
  reasons: string[];
}

export interface RetrievedPage {
  page_id: string;
  title: string;
  score: number;
}

export interface SoftConcern {
  page_id: string;
  quote: string;
  concern: string;
  verified: boolean;
}

export interface Step {
  name: string;
  ms: number;
  summary: string;
  detail?: unknown;
}

export interface ReconResult {
  id: string;
  ts: string;
  user: string;
  request: string;
  context: AskInput["context"];
  intent: Intent;
  facts: Facts;
  retrieved: RetrievedPage[];
  evaluations: RuleEval[];
  concerns: SoftConcern[];
  decision: Decision;
  decision_reason: string;
  response: string;
  /** Checks run on the model's output before it was released. */
  checks: { name: string; ok: boolean; note?: string }[];
  used_fallback: boolean;
  /** How many model attempts were needed before the output passed its checks. */
  attempts: number;
  provider: string;
  steps: Step[];
  total_ms: number;
}
