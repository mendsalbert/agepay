import { describe, expect, it } from "vitest";
import { evaluateSpendingPolicy } from "../src/policy/engine";
import type { PaymentIntent, SpendingPermission } from "../src/types";

function permission(overrides: Partial<SpendingPermission> = {}): SpendingPermission {
  return {
    id: "perm_research",
    agentId: "agent_research",
    ownerLabel: "Owner",
    maxPerTransaction: 10,
    maxPerDay: 50,
    spentToday: 0,
    maxPerWeek: 100,
    spentThisWeek: 0,
    currency: "CCD",
    allowedTokens: ["CCD"],
    allowedRecipients: ["agent_data", "3DataIntelligence"],
    allowedCategories: ["research-data"],
    humanApprovalAbove: 5,
    agentToAgentAllowed: true,
    requireRegisteredRecipient: true,
    expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    revocable: true,
    revoked: false,
    signatureKind: "concordium-id",
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

function intent(overrides: Partial<PaymentIntent> = {}): PaymentIntent {
  return {
    id: "intent_1",
    agentId: "agent_research",
    permissionId: "perm_research",
    recipientAgentId: "agent_data",
    recipientAddress: "3DataIntelligence",
    amount: 3,
    currency: "CCD",
    category: "research-data",
    rail: "x402",
    idempotencyKey: "key-1",
    ...overrides,
  };
}

describe("evaluateSpendingPolicy", () => {
  it("approves a 3 CCD payment to a registered recipient", () => {
    const result = evaluateSpendingPolicy(permission(), intent(), { recipientRegistered: true });
    expect(result.verdict).toBe("APPROVED");
    expect(result.allowed).toBe(true);
  });

  it("rejects an amount above the per-transaction limit before any execution", () => {
    const result = evaluateSpendingPolicy(permission(), intent({ amount: 15 }), {
      recipientRegistered: true,
    });
    expect(result.verdict).toBe("REJECTED");
    expect(result.allowed).toBe(false);
    expect(result.reasons[0]).toBe(
      "Transaction rejected: Requested amount exceeds the agent's authorised transaction limit.",
    );
  });

  it("requires a human when the amount is above the unattended threshold", () => {
    const result = evaluateSpendingPolicy(permission(), intent({ amount: 6 }), {
      recipientRegistered: true,
    });
    expect(result.verdict).toBe("REQUIRES_HUMAN_APPROVAL");
    expect(result.allowed).toBe(false);
  });

  it("rejects a spent daily allowance", () => {
    const result = evaluateSpendingPolicy(permission({ spentToday: 48 }), intent({ amount: 3 }), {
      recipientRegistered: true,
    });
    expect(result.verdict).toBe("REJECTED");
    expect(result.reasons[0]).toMatch(/daily spending limit/);
  });

  it("returns EXPIRED and REVOKED as distinct verdicts", () => {
    expect(
      evaluateSpendingPolicy(
        permission({ expiresAt: new Date(Date.now() - 1000).toISOString() }),
        intent(),
        { recipientRegistered: true },
      ).verdict,
    ).toBe("EXPIRED");
    expect(
      evaluateSpendingPolicy(permission({ revoked: true }), intent(), { recipientRegistered: true })
        .verdict,
    ).toBe("REVOKED");
    expect(
      evaluateSpendingPolicy(permission({ suspended: true }), intent(), {
        recipientRegistered: true,
      }).verdict,
    ).toBe("REVOKED");
  });

  it("rejects a monthly limit and allows a human-approved amount inside the hard caps", () => {
    expect(
      evaluateSpendingPolicy(permission({ maxPerMonth: 10, spentThisMonth: 8 }), intent({ amount: 3 }), {
        recipientRegistered: true,
      }).verdict,
    ).toBe("REJECTED");
    expect(
      evaluateSpendingPolicy(permission(), intent({ amount: 6 }), {
        recipientRegistered: true,
        humanApproved: true,
      }).verdict,
    ).toBe("APPROVED");
  });

  it("rejects an unregistered recipient, a disallowed token, and a replayed key", () => {
    expect(
      evaluateSpendingPolicy(permission(), intent(), { recipientRegistered: false }).verdict,
    ).toBe("REJECTED");
    expect(
      evaluateSpendingPolicy(permission(), intent({ currency: "EURR" }), {
        recipientRegistered: true,
      }).reasons[0],
    ).toMatch(/allowlist/);
    expect(
      evaluateSpendingPolicy(permission(), intent(), {
        recipientRegistered: true,
        consumedIdempotencyKeys: new Set(["key-1"]),
      }).reasons[0],
    ).toBe("Duplicate authorisation request");
  });
});
