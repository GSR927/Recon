import { createRecon } from "../core/recon.js";
import type { ReconResult } from "../core/types.js";

const MAYA = "I have a fix ready. How do I release on a Friday?";

const SCENARIOS: Record<string, { user: string; message: string; context?: { service?: string; approved_by?: string } }[]> = {
  maya: [{ user: "maya", message: MAYA }],
  // The same story, played out: Maya answers the service question, then gets sign-off from the wrong and then the right person.
  full: [
    { user: "maya", message: MAYA },
    { user: "maya", message: "It's a one-line fix in billing. How do I release it on Friday?", context: { service: "billing" } },
    { user: "maya", message: "Dan said it's fine. How do I release on Friday now?", context: { service: "billing", approved_by: "Dan Reyes" } },
    { user: "maya", message: "Dana and the on-call engineer both signed off. How do I release on Friday?", context: { service: "billing", approved_by: "Priya Nair and Dana Okafor" } },
    { user: "sam", message: "Can I paste this customer invoice export into ChatGPT to summarise it?" },
    { user: "sam", message: "What does our rollback process look like?" },
  ],
};

const name = process.argv[2] ?? "maya";
const recon = createRecon();
console.log(`Recon demo "${name}" · model: ${recon.llm?.name ?? "none (deterministic only)"}\n`);

for (const s of SCENARIOS[name] ?? SCENARIOS.maya) {
  console.log(`\n━━ ${s.user} asks: ${s.message}${s.context ? `   ${JSON.stringify(s.context)}` : ""}`);
  const r: ReconResult = await recon.ask(s);
  for (const st of r.steps) console.log(`  · ${st.name.padEnd(24)} ${st.summary}`);
  console.log(`\n  DECISION: ${r.decision.toUpperCase()}  (${r.total_ms} ms, ${r.provider}${r.used_fallback ? ", fallback" : ""})\n`);
  console.log(r.response.split("\n").map((l) => `  │ ${l}`).join("\n"));
}
