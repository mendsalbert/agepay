import { describe, expect, it } from "vitest";
import { interpretPaymentInstruction } from "../src/agent/interpret";
import { ccdToMicro, memoMatches, paymentMemo } from "../src/payments/money";
import { approvePayment, authorisePayment, bindPaymentSender, revokePermission, runFinancialInstruction } from "../src/payments/flow";
import { AgePayStore } from "../src/store/memory";

const secret = "test-secret";

function seeded() {
  const store = new AgePayStore();
  store.seedDemo();
  return store;
}

describe("ccd amounts and memos", () => {
  it("converts CCD to microCCD and matches memos", () => {
    expect(ccdToMicro("5")).toBe(5_000_000n);
    expect(ccdToMicro("0.5")).toBe(500_000n);
    expect(memoMatches(Buffer.from("agepay:pay_ab", "utf8").toString("hex"), "agepay:pay_ab")).toBe(true);
    expect(paymentMemo("pay_ab")).toBe("agepay:pay_ab");
  });
});

describe("instruction and authorisation", () => {
  it("understands a payment to the data provider and approves 3 CCD", () => {
    const store = seeded();
    const result = runFinancialInstruction(
      store,
      { agentId: "agent_research", instruction: "Pay the data provider 3 CCD for the latest market intelligence report." },
      secret,
    );
    expect(result.decision?.verdict).toBe("APPROVED");
    expect(result.payment?.status).toBe("authorized");
    expect(result.payment?.chainStatus).toBe("not_broadcast");
    expect(result.payment?.txHash).toBeUndefined();
    expect(result.trace.map((step) => step.tool)).toContain("check_payment_authorisation");
  });

  it("rejects an amount above the per-transaction limit with no transaction hash", () => {
    const store = seeded();
    const result = runFinancialInstruction(
      store,
      { agentId: "agent_research", instruction: "Pay the data provider 15 CCD for the report." },
      secret,
    );
    expect(result.decision?.verdict).toBe("REJECTED");
    expect(result.payment?.txHash).toBeUndefined();
    expect(result.payment?.chainStatus).toBe("not_broadcast");
  });

  it("asks for a human above the unattended threshold and still blocks after revocation", () => {
    const store = seeded();
    const pending = runFinancialInstruction(
      store,
      { agentId: "agent_research", instruction: "Pay the data provider 6 CCD for the report." },
      secret,
    );
    expect(pending.decision?.verdict).toBe("REQUIRES_HUMAN_APPROVAL");
    const permissionId = pending.payment?.intent.permissionId;
    expect(permissionId).toBeTruthy();
    revokePermission(store, permissionId!);
    expect(pending.payment?.status).toBe("rejected");
    expect(pending.payment?.policyVerdict).toBe("REVOKED");
    expect(pending.payment?.txHash).toBeUndefined();
    const approved = approvePayment(store, pending.payment!.id, secret, true);
    expect(approved.ok).toBe(false);
    expect(approved.payment?.status).toBe("rejected");
    expect(approved.payment?.txHash).toBeUndefined();
  });

  it("does not treat a repeated idempotency key as a second payment", () => {
    const store = seeded();
    const first = authorisePayment(
      store,
      {
        agentId: "agent_research",
        recipientAgentId: "agent_data",
        recipientAddress: "4DataProviderAccount",
        amount: 3,
        category: "research-data",
        purpose: "report",
        idempotencyKey: "same-key",
      },
      secret,
    );
    const second = authorisePayment(
      store,
      {
        agentId: "agent_research",
        recipientAgentId: "agent_data",
        recipientAddress: "4DataProviderAccount",
        amount: 3,
        category: "research-data",
        purpose: "report",
        idempotencyKey: "same-key",
      },
      secret,
    );
    expect(second.replayed).toBe(true);
    expect(second.payment?.id).toBe(first.payment?.id);
    expect(store.payments.size).toBe(1);
  });

  it("records the research agent wallet as the sender", () => {
    const store = seeded();
    const payer = store.agents.get("agent_research");
    const payee = store.agents.get("agent_data");
    const sender = "4PaYSPERpTeYjQ1yQ6fZCakVoxv8YTKhp7cSVo2mtEGgcG3fR2";
    const recipient = "3avrifNfXHYJ3uTjP9XYyq6vDz43yLrFyGjz4meqzNmLjpa8ya";
    payer!.walletAddress = sender;
    payee!.walletAddress = recipient;
    const result = runFinancialInstruction(
      store,
      { agentId: "agent_research", instruction: "Pay the data provider 3 CCD for the latest market intelligence report." },
      secret,
    );
    expect(result.payment?.intent.senderAddress).toBe(sender);
    expect(result.payment?.intent.recipientAddress).toBe(recipient);
    expect(bindPaymentSender(result.payment!, sender)).toBeUndefined();
  });

  it("keeps a payment signable when the signer arrives at confirmation", () => {
    const store = seeded();
    const payee = store.agents.get("agent_data");
    const sender = "4PaYSPERpTeYjQ1yQ6fZCakVoxv8YTKhp7cSVo2mtEGgcG3fR2";
    const recipient = "3avrifNfXHYJ3uTjP9XYyq6vDz43yLrFyGjz4meqzNmLjpa8ya";
    payee!.walletAddress = recipient;
    const result = runFinancialInstruction(
      store,
      { agentId: "agent_research", instruction: "Pay the data provider 3 CCD for the latest market intelligence report." },
      secret,
    );
    expect(result.payment?.intent.senderAddress).toBeUndefined();
    expect(bindPaymentSender(result.payment!, sender)).toBeUndefined();
    expect(result.payment?.intent.senderAddress).toBe(sender);
  });

  it("refuses a named agent whose wallet does not match the stated account", () => {
    const store = seeded();
    const data = store.agents.get("agent_data");
    data!.walletAddress = "4aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
    const parsed = interpretPaymentInstruction(
      "Pay the data provider 3 CCD to 4bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
      [...store.agents.values()],
    );
    expect(parsed.ok).toBe(false);
  });
});
