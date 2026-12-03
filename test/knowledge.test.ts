import { describe, expect, it } from "vitest";
import { Knowledge } from "../src/core/knowledge.js";

const kn = new Knowledge();

describe("knowledge base", () => {
  it("loads every page and its rules", () => {
    expect(kn.pages.map((p) => p.id).sort()).toEqual(["billing-service", "data-handling", "decisions", "goals", "oncall", "release-process"]);
    expect(kn.allRules().map((r) => r.rule.id).sort()).toEqual(["BIL-1", "DATA-1", "REL-2", "REL-3"]);
  });

  it("has no truncated rule text (a '#' in unquoted YAML silently cuts a line short)", () => {
    for (const { rule } of kn.allRules()) {
      for (const text of [rule.statement, rule.why, rule.how_to_comply, ...rule.questions]) {
        expect(text, `${rule.id}: "${text}"`).toMatch(/[.?!"')]$/);
      }
    }
  });

  it("knows who is on call on a given date", () => {
    expect(kn.onCallOn("2026-11-27")?.name).toBe("Priya Nair");
    expect(kn.onCallOn("2026-12-04")?.name).toBe("Tomás Silva");
    expect(kn.onCallOn("2026-12-07")?.name).toBe("Dana Okafor");
  });

  it("retrieves the right page for a question", () => {
    expect(kn.search("how do I release on a Friday")[0].page_id).toBe("release-process");
    expect(kn.search("who is on call this week")[0].page_id).toBe("oncall");
    expect(kn.search("what is our rollback process")[0].page_id).toBe("release-process");
    expect(kn.search("can I paste customer data into chatgpt")[0].page_id).toBe("data-handling");
  });
});
