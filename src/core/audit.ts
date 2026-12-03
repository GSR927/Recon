import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { ReconResult } from "./types.js";

const HERE = dirname(fileURLToPath(import.meta.url));
const DEFAULT_PATH = join(process.env.RECON_DATA_DIR ?? join(HERE, "..", "..", "data"), "audit.jsonl");

/**
 * Append-only JSONL. The MCP server and the UI's API are separate processes, so
 * a plain file is the simplest shared store: appends are atomic enough for this,
 * and every decision stays inspectable with `cat`.
 */
export class AuditLog {
  constructor(private readonly path = DEFAULT_PATH) {
    mkdirSync(dirname(path), { recursive: true });
  }

  append(r: ReconResult): void {
    appendFileSync(this.path, `${JSON.stringify(r)}\n`);
  }

  all(): ReconResult[] {
    if (!existsSync(this.path)) return [];
    return readFileSync(this.path, "utf8")
      .split("\n")
      .filter(Boolean)
      .flatMap((l) => {
        try {
          return [JSON.parse(l) as ReconResult];
        } catch {
          return []; // a half-written line must not take the UI down
        }
      })
      .reverse();
  }

  get(id: string): ReconResult | undefined {
    return this.all().find((r) => r.id === id);
  }
}
