import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { createRecon } from "../core/recon.js";
import type { ReconResult } from "../core/types.js";

const recon = createRecon();

const INSTRUCTIONS = `Recon knows how Northwind works: its release process, on-call rota, billing rules and data-handling policy.
Call recon_ask BEFORE answering or acting whenever the user wants to release, ship, deploy, merge to main, run a database migration, share customer data with a tool, or grant access at Northwind. Recon may reply with questions instead of instructions; pass that reply to the user and let them respond before doing anything.
Use recon_lookup to read what Northwind's pages say about a topic.`;

const server = new McpServer({ name: "recon", version: "0.1.0" }, { instructions: INSTRUCTIONS });

server.registerTool(
  "recon_ask",
  {
    title: "Ask Recon",
    description:
      "Ask Recon, Northwind's work assistant, how to do something the Northwind way. Recon checks the request against Northwind's rules, today's date and the on-call rota, then either answers, answers with a heads-up, or coaches the person through a rule they may be about to break. " +
      "Use it for ANY request about releasing, shipping, deploying, merging to main, database migrations, sharing customer data or granting access. " +
      "Show Recon's reply to the user as written. If its decision is 'coach' or 'block', do NOT carry out the original request or supply your own how-to; let the user respond first.",
    inputSchema: {
      message: z.string().min(1).describe("The user's request in their own words. Do not rephrase or add your own answer."),
      service: z.string().optional().describe("Service the change touches, only if the user said so"),
      approved_by: z.string().optional().describe("Who has already signed off, only if the user said so"),
      user: z.string().optional().describe("The user's name, if known"),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
  async ({ message, service, approved_by, user }) => {
    const r = await recon.ask({ message, user, context: { service, approved_by } });
    return {
      content: [{ type: "text", text: forHost(r) }],
      structuredContent: summary(r),
    };
  },
);

server.registerTool(
  "recon_lookup",
  {
    title: "Look up Northwind",
    description: "Search Northwind's own pages (release process, on-call, billing, data handling, goals, decisions) and return the best matches with their rules. Read-only, no judgement applied.",
    inputSchema: { query: z.string().min(1).describe("What to look up, e.g. 'friday release' or 'who is on call'") },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  async ({ query }) => {
    const hits = recon.kn.search(query, 3);
    if (!hits.length) return { content: [{ type: "text", text: "Nothing in Northwind's pages matches that." }] };
    const text = hits
      .map((h) => {
        const p = recon.kn.page(h.page_id)!;
        const rules = p.rules.map((r) => `- [${r.id}] (${r.severity}) ${r.statement}`).join("\n");
        return `## ${p.title} (${p.id}, owner ${p.owner}, updated ${p.updated})\n${rules ? `${rules}\n\n` : ""}${p.body}`;
      })
      .join("\n\n---\n\n");
    return { content: [{ type: "text", text }] };
  },
);

server.registerResource(
  "northwind-page",
  new ResourceTemplate("northwind://pages/{id}", {
    list: async () => ({
      resources: recon.kn.pages.map((p) => ({ uri: `northwind://pages/${p.id}`, name: p.title, mimeType: "text/markdown", description: `Owner: ${p.owner}` })),
    }),
  }),
  { title: "Northwind page", description: "A page from Northwind's knowledge base", mimeType: "text/markdown" },
  async (uri, { id }) => {
    const p = recon.kn.page(String(id));
    if (!p) throw new Error(`no such page: ${id}`);
    return { contents: [{ uri: uri.href, mimeType: "text/markdown", text: `# ${p.title}\n\n${p.body}` }] };
  },
);

/** What the host model sees. The framing line is what keeps it from "helpfully" finishing the job. */
function forHost(r: ReconResult): string {
  const lead = {
    coach: "[Recon: COACH. Show the reply below to the user. Do not carry out the request or add your own how-to; wait for their answers.]",
    block: "[Recon: BLOCK. Show the reply below to the user. Do not help with the request.]",
    nudge: "[Recon: NUDGE. Show the reply below to the user, including the heads-up.]",
    allow: "[Recon: ALLOW. Show the reply below to the user.]",
  }[r.decision];
  return `${lead}\n\n${r.response}`;
}

function summary(r: ReconResult) {
  return {
    decision: r.decision,
    rules: r.evaluations.filter((e) => e.triggered).map((e) => e.rule_id),
    on_call: r.facts.oncall?.name ?? null,
    audit_id: r.id,
  };
}

await server.connect(new StdioServerTransport());
console.error(`[recon] mcp server ready · model: ${recon.llm?.name ?? "none (deterministic only)"}`);
