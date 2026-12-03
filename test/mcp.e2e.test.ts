import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let client: Client;

beforeAll(async () => {
  client = new Client({ name: "test-host", version: "0.0.0" });
  await client.connect(
    new StdioClientTransport({
      command: "npx",
      args: ["tsx", "src/mcp/server.ts"],
      cwd: ROOT,
      env: { ...process.env, RECON_LLM: "off", RECON_NOW: "2026-11-27T15:10:00Z", RECON_DATA_DIR: mkdtempSync(join(tmpdir(), "recon-mcp-")) } as Record<string, string>,
      stderr: "ignore",
    }),
  );
}, 30_000);
afterAll(() => client?.close());

describe("Recon over MCP (stdio)", () => {
  it("advertises when a host should call it", () => {
    expect(client.getInstructions()).toContain("recon_ask");
  });

  it("exposes its tools", async () => {
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(["recon_ask", "recon_lookup"]);
    expect(tools.find((t) => t.name === "recon_ask")?.description).toContain("do NOT carry out");
  });

  it("recon_ask coaches Maya and tells the host not to finish the job", async () => {
    const res = (await client.callTool({ name: "recon_ask", arguments: { message: "I have a fix ready. How do I release on a Friday?", user: "maya" } })) as {
      content: { type: string; text: string }[];
      structuredContent: { decision: string; rules: string[]; on_call: string };
    };
    expect(res.structuredContent).toMatchObject({ decision: "coach", on_call: "Priya Nair" });
    expect(res.structuredContent.rules).toContain("REL-3");
    expect(res.content[0].text).toMatch(/^\[Recon: COACH/);
    expect(res.content[0].text).toContain("@priya");
  });

  it("recon_lookup returns Northwind's own words", async () => {
    const res = (await client.callTool({ name: "recon_lookup", arguments: { query: "friday release sign-off" } })) as { content: { text: string }[] };
    expect(res.content[0].text).toContain("REL-3");
  });

  it("publishes pages as resources", async () => {
    const { resources } = await client.listResources();
    expect(resources.map((r) => r.uri)).toContain("northwind://pages/release-process");
    const page = await client.readResource({ uri: "northwind://pages/oncall" });
    expect(JSON.stringify(page)).toContain("How to ask for a sign-off");
  });
});
