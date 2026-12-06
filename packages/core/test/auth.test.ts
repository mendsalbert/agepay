import { describe, expect, it } from "vitest";
import { createOwnedAgent } from "../src/agents/create";
import { issueChallenge, openSession } from "../src/auth/session";
import { AgePayStore } from "../src/store/memory";

function store() {
  const next = new AgePayStore();
  next.seedDemo();
  return next;
}

describe("wallet sign-in challenges", () => {
  it("rejects a reused challenge", () => {
    const current = store();
    const challenge = issueChallenge(current, "3dt3UMPzRASZndjmKpSWgCP2HhmoxZrgs8FDPtZjNHZzj13hhB");
    const first = openSession(current, challenge.id, challenge.address);
    const second = openSession(current, challenge.id, challenge.address);
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(false);
  });

  it("rejects an expired challenge", () => {
    const current = store();
    const challenge = issueChallenge(current, "3dt3UMPzRASZndjmKpSWgCP2HhmoxZrgs8FDPtZjNHZzj13hhB", new Date("2020-01-01T00:00:00Z"));
    const result = openSession(current, challenge.id, challenge.address, new Date("2020-01-01T00:06:00Z"));
    expect(result.ok).toBe(false);
  });
});

describe("agent creation", () => {
  it("creates a spending permission without claiming chain registration", () => {
    const current = store();
    const result = createOwnedAgent(current, {
      name: "Desk Research",
      description: "Buys reports from registered providers.",
      category: "research",
      purpose: "Purchase research.",
      capabilities: ["research"],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.agent.status).toBe("pending");
    expect(result.agent.verifiedByConcordium).toBe(false);
    expect(result.permission?.maxPerTransaction).toBe(5);
    expect(result.permission?.maxPerDay).toBe(20);
    expect(result.permission?.maxPerMonth).toBe(100);
  });
});
