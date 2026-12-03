import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { AnthropicApiLLM, selectLLM } from "../src/core/llm.js";

afterEach(() => vi.unstubAllGlobals());

describe("anthropic api provider (stubbed network: no key is available to run it live)", () => {
  const schema = z.object({ action: z.enum(["release", "other"]) });

  it("forces a single tool call and parses its input", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ content: [{ type: "tool_use", input: { action: "release" } }] })));
    vi.stubGlobal("fetch", fetchMock);
    const out = await new AnthropicApiLLM("sk-test", "m").json({ system: "s", user: "u", schema, label: "classify" });
    expect(out).toEqual({ action: "release" });
    const [url, init] = fetchMock.mock.calls[0];
    const body = JSON.parse(init.body);
    expect(url).toBe("https://api.anthropic.com/v1/messages");
    expect(init.headers["x-api-key"]).toBe("sk-test");
    expect(body.tool_choice).toEqual({ type: "tool", name: "classify" });
    expect(body.tools[0].input_schema.properties.action.enum).toEqual(["release", "other"]);
    expect(body.tools[0].input_schema.$schema).toBeUndefined();
  });

  it("rejects output that does not match the schema", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ content: [{ type: "tool_use", input: { action: "ship-it" } }] }))));
    await expect(new AnthropicApiLLM("k").json({ system: "", user: "", schema, label: "x" })).rejects.toThrow();
  });

  it("surfaces API errors", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("overloaded", { status: 529 })));
    await expect(new AnthropicApiLLM("k").json({ system: "", user: "", schema, label: "x" })).rejects.toThrow(/529/);
  });
});

describe("provider selection", () => {
  it("is offline inside a nested call, to prevent recursion", () => expect(selectLLM({ RECON_INNER: "1", ANTHROPIC_API_KEY: "k" } as NodeJS.ProcessEnv)).toBeNull());
  it("can be switched off", () => expect(selectLLM({ RECON_LLM: "off" } as NodeJS.ProcessEnv)).toBeNull());
  it("prefers an API key when present", () => expect(selectLLM({ ANTHROPIC_API_KEY: "k" } as NodeJS.ProcessEnv)?.name).toContain("anthropic-api"));
  it("insists on a key when asked for the API", () => expect(() => selectLLM({ RECON_LLM: "anthropic" } as NodeJS.ProcessEnv)).toThrow(/ANTHROPIC_API_KEY/));
});
