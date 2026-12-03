import { execFileSync, spawn } from "node:child_process";
import { z } from "zod";

/**
 * The model is a component, not the controller. Recon only ever asks it for
 * *structured* output that code then validates, so every provider exposes the
 * same narrow interface: give me JSON matching this schema.
 */
export interface JsonRequest<T> {
  system: string;
  user: string;
  schema: z.ZodType<T>;
  label: string;
}
export interface LLM {
  name: string;
  json<T>(req: JsonRequest<T>): Promise<T>;
}

const TIMEOUT_MS = Number(process.env.RECON_LLM_TIMEOUT_MS ?? 90_000);

/** Direct API call. Needs ANTHROPIC_API_KEY. */
export class AnthropicApiLLM implements LLM {
  readonly name: string;
  constructor(
    private readonly apiKey: string,
    private readonly model = process.env.RECON_MODEL ?? "claude-sonnet-5-5",
  ) {
    this.name = `anthropic-api:${model}`;
  }

  async json<T>({ system, user, schema, label }: JsonRequest<T>): Promise<T> {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        "content-type": "application/json",
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: this.model,
        max_tokens: 1500,
        temperature: 0,
        system,
        messages: [{ role: "user", content: user }],
        // Forcing a single tool call is the structured-output mechanism: the model can only answer in this shape.
        tools: [{ name: label, description: "Return your answer.", input_schema: jsonSchema(schema) }],
        tool_choice: { type: "tool", name: label },
      }),
    });
    if (!res.ok) throw new Error(`anthropic api ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const body = (await res.json()) as { content: { type: string; input?: unknown }[] };
    const block = body.content.find((c) => c.type === "tool_use");
    if (!block) throw new Error("anthropic api returned no tool_use block");
    return schema.parse(block.input);
  }
}

/**
 * Uses the `claude` CLI in print mode, so an existing Claude Code subscription
 * works with no API key. Tools, MCP servers, slash commands and settings are all
 * disabled: this is a bare model call, and it must never be able to reach
 * Recon's own MCP server (which would recurse).
 */
export class ClaudeCliLLM implements LLM {
  readonly name: string;
  constructor(private readonly model = process.env.RECON_MODEL) {
    this.name = `claude-cli${model ? `:${model}` : ""}`;
  }

  async json<T>({ system, user, schema }: JsonRequest<T>): Promise<T> {
    const args = [
      "-p",
      user,
      "--system-prompt",
      system,
      "--output-format",
      "json",
      "--json-schema",
      JSON.stringify(jsonSchema(schema)),
      "--tools",
      "",
      "--no-session-persistence",
      "--disable-slash-commands",
      "--strict-mcp-config",
      "--mcp-config",
      '{"mcpServers":{}}',
      "--setting-sources",
      "",
      ...(this.model ? ["--model", this.model] : []),
    ];
    const stdout = await run("claude", args);
    const outer = JSON.parse(stdout) as { is_error?: boolean; result?: string; structured_output?: unknown };
    if (outer.is_error) throw new Error(`claude cli error: ${String(outer.result).slice(0, 300)}`);
    const payload = outer.structured_output ?? extractJson(String(outer.result ?? ""));
    return schema.parse(payload);
  }
}

/** zod's JSON Schema output minus the `$schema` URI, which the claude CLI's validator cannot resolve. */
function jsonSchema(schema: z.ZodType): Record<string, unknown> {
  const { $schema: _omit, ...rest } = z.toJSONSchema(schema) as Record<string, unknown>;
  return rest;
}

function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = (fenced ? fenced[1] : text).trim();
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  return JSON.parse(start >= 0 ? raw.slice(start, end + 1) : raw);
}

function run(cmd: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    // RECON_INNER tells any nested Recon process to stay offline instead of calling us again.
    const child = spawn(cmd, args, {
      env: { ...process.env, RECON_INNER: "1" },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let out = "";
    let err = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error(`${cmd} timed out after ${TIMEOUT_MS}ms`));
    }, TIMEOUT_MS);
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err += d));
    child.on("error", (e) => {
      clearTimeout(timer);
      reject(e);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      code === 0 ? resolve(out) : reject(new Error(`${cmd} exited ${code}: ${err.slice(0, 300) || out.slice(0, 300)}`));
    });
  });
}

/**
 * RECON_LLM = anthropic | claude-cli | off | auto (default).
 * Returns null for "no model": the pipeline still works, using its deterministic paths.
 */
export function selectLLM(env = process.env): LLM | null {
  if (env.RECON_INNER) return null;
  const mode = env.RECON_LLM ?? "auto";
  if (mode === "off") return null;
  if (mode === "anthropic" || (mode === "auto" && env.ANTHROPIC_API_KEY)) {
    if (!env.ANTHROPIC_API_KEY) throw new Error("RECON_LLM=anthropic needs ANTHROPIC_API_KEY");
    return new AnthropicApiLLM(env.ANTHROPIC_API_KEY);
  }
  if (mode === "claude-cli" || (mode === "auto" && hasCommand("claude"))) return new ClaudeCliLLM();
  if (mode === "auto") return null;
  throw new Error(`unknown RECON_LLM: ${mode}`);
}

function hasCommand(cmd: string): boolean {
  try {
    execFileSync("which", [cmd], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}
