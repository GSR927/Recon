import { existsSync, readFileSync } from "node:fs";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { z } from "zod";
import { createRecon } from "../core/recon.js";
import { DECISIONS, type ReconResult } from "../core/types.js";

const recon = createRecon();
const app = new Hono();

const summarise = (r: ReconResult) => ({
  id: r.id,
  ts: r.ts,
  user: r.user,
  request: r.request,
  decision: r.decision,
  rule_ids: r.evaluations.filter((e) => e.triggered).map((e) => e.rule_id),
  provider: r.provider,
  used_fallback: r.used_fallback,
  total_ms: r.total_ms,
});

app.get("/api/health", (c) => c.json({ ok: true, provider: recon.llm?.name ?? "none (deterministic only)" }));

app.get("/api/overview", (c) => {
  const all = recon.audit.all();
  const by = Object.fromEntries(DECISIONS.map((d) => [d, all.filter((r) => r.decision === d).length]));
  return c.json({
    total: all.length,
    by_decision: by,
    intervened: (by.coach ?? 0) + (by.block ?? 0),
    provider: recon.llm?.name ?? "none (deterministic only)",
    pages: recon.kn.pages.length,
    rules: recon.kn.allRules().length,
  });
});

app.get("/api/events", (c) => c.json(recon.audit.all().map(summarise)));

app.get("/api/events/:id", (c) => {
  const r = recon.audit.get(c.req.param("id"));
  return r ? c.json(r) : c.json({ error: "not found" }, 404);
});

const AskBody = z.object({
  message: z.string().min(1).max(4000),
  user: z.string().max(80).optional(),
  context: z.object({ service: z.string().optional(), approved_by: z.string().optional() }).optional(),
});
app.post("/api/ask", async (c) => {
  const parsed = AskBody.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: "invalid body", issues: parsed.error.issues }, 400);
  return c.json(await recon.ask(parsed.data));
});

app.get("/api/knowledge", (c) =>
  c.json(recon.kn.pages.map((p) => ({ id: p.id, title: p.title, owner: p.owner, updated: p.updated, rules: p.rules.map((r) => ({ id: r.id, severity: r.severity, statement: r.statement })) }))),
);

// Serve the built UI, if there is one.
const DIST = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "web", "dist");
const MIME: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json" };
app.get("*", (c) => {
  if (!existsSync(DIST)) return c.text("UI not built. Run `npm run build`, or `npm run web` for the dev server.", 404);
  const path = c.req.path === "/" ? "index.html" : c.req.path.slice(1);
  const file = join(DIST, path);
  const ok = file.startsWith(DIST) && existsSync(file) && !file.endsWith("/");
  const target = ok ? file : join(DIST, "index.html");
  return c.body(readFileSync(target), 200, { "content-type": MIME[extname(target)] ?? "application/octet-stream" });
});

const port = Number(process.env.RECON_PORT ?? 8787);
serve({ fetch: app.fetch, port, hostname: "127.0.0.1" }, () => console.log(`Recon API on http://127.0.0.1:${port} · model: ${recon.llm?.name ?? "none (deterministic only)"}`));
