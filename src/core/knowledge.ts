import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse as parseYaml } from "yaml";
import { PageFrontmatterSchema, type Page, type Person, type RetrievedPage, type Rule } from "./types.js";

const HERE = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_KNOWLEDGE_DIR = process.env.RECON_KNOWLEDGE_DIR ?? join(HERE, "..", "..", "knowledge");

export class Knowledge {
  readonly pages: Page[];
  private readonly rotation: { from: string; name: string; handle: string }[];
  readonly timezone: string;
  private readonly index: { page: Page; tokens: Map<string, number>; len: number }[];
  private readonly df = new Map<string, number>();
  private readonly avgLen: number;

  constructor(dir = DEFAULT_KNOWLEDGE_DIR) {
    const parsed = readdirSync(dir)
      .filter((f) => f.endsWith(".md"))
      .sort()
      .map((f) => parsePage(readFileSync(join(dir, f), "utf8"), f));
    this.pages = parsed.map((p) => p.page);
    // Rotation and timezone are declared in whichever page owns them (oncall.md).
    this.rotation = parsed
      .flatMap((p) => p.fm.rotation ?? [])
      .sort((a, b) => a.from.localeCompare(b.from));
    this.timezone = parsed.find((p) => p.fm.timezone)?.fm.timezone ?? "UTC";

    this.index = this.pages.map((page) => {
      const tokens = new Map<string, number>();
      // Rule text lives in frontmatter, not the body, and is the most authoritative text on the page: index it, doubled.
      const ruleText = page.rules.map((r) => `${r.statement} ${r.why}`).join(" ");
      const words = tokenize(`${page.title} ${page.title} ${ruleText} ${page.body}`);
      for (const w of words) tokens.set(w, (tokens.get(w) ?? 0) + 1);
      return { page, tokens, len: words.length };
    });
    for (const doc of this.index) for (const t of doc.tokens.keys()) this.df.set(t, (this.df.get(t) ?? 0) + 1);
    this.avgLen = this.index.reduce((s, d) => s + d.len, 0) / Math.max(1, this.index.length);
  }

  page(id: string): Page | undefined {
    return this.pages.find((p) => p.id === id);
  }

  allRules(): { rule: Rule; page: Page }[] {
    return this.pages.flatMap((page) => page.rules.map((rule) => ({ rule, page })));
  }

  /** Every person Recon is allowed to name. Used to catch invented handles in model output. */
  people(): Person[] {
    const seen = new Map<string, Person>();
    for (const r of this.rotation) seen.set(r.handle, { name: r.name, handle: r.handle });
    return [...seen.values()];
  }

  /** Who is on call on the given calendar date (YYYY-MM-DD)? */
  onCallOn(date: string): Person | undefined {
    let current: Person | undefined;
    for (const r of this.rotation) {
      if (r.from <= date) current = { name: r.name, handle: r.handle };
    }
    return current;
  }

  /** BM25 over whole pages. Small corpus, so no embeddings needed. */
  search(query: string, limit = 3): RetrievedPage[] {
    const q = tokenize(query);
    const N = this.index.length;
    const k1 = 1.4;
    const b = 0.75;
    return this.index
      .map(({ page, tokens, len }) => {
        let score = 0;
        for (const term of new Set(q)) {
          const tf = tokens.get(term) ?? 0;
          if (!tf) continue;
          const df = this.df.get(term) ?? 0;
          const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
          score += idf * ((tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * len) / this.avgLen)));
        }
        return { page_id: page.id, title: page.title, score: Math.round(score * 100) / 100 };
      })
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }
}

function parsePage(raw: string, file: string) {
  const m = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) throw new Error(`${file}: missing frontmatter`);
  const fm = PageFrontmatterSchema.parse(parseYaml(m[1]));
  const page: Page = { id: fm.id, title: fm.title, owner: fm.owner, updated: fm.updated, rules: fm.rules, body: m[2].trim() };
  return { page, fm };
}

const STOP = new Set(
  "a an the and or of to in on is it for with that this be are as at by we you i my our do how can what who whom whose when where which why should would could will there they them their have has had was were from about not if so then than one me us your its into".split(" "),
);
function tokenize(s: string): string[] {
  return s
    .toLowerCase()
    // Normalise common spelling variants so "on call", "on-call" and "oncall" are one term.
    .replace(/on[- ]call/g, "oncall")
    .replace(/roll(ing|ed)?[- ]?back/g, "rollback")
    .replace(/sign[- ]?offs?/g, "signoff")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP.has(w))
    .map((w) => (w.length > 4 ? w.replace(/(ing|es|s|ed)$/, "") : w));
}
