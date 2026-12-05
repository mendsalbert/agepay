import { randomBytes } from "node:crypto";
import {
  createAuditReceipt,
  createPaymentRecord,
  evaluateSpendingPolicy,
  getStore,
  settlePayment,
  type PaymentIntent,
} from "@agepay/core";

const RECEIPT_SECRET = process.env.AGEPAY_RECEIPT_SECRET ?? "dev-receipt-secret-change-me";

export function getOverview() {
  const store = getStore();
  return {
    agents: [...store.agents.values()],
    permissions: [...store.permissions.values()],
    payments: [...store.payments.values()].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    ),
    receipts: [...store.receipts.values()].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    ),
    humans: [...store.humans.values()],
  };
}

export async function runHackathonDemo(amount = 42) {
  const store = getStore();
  const payer = store.agents.get("agent_agepay");
  const payee = store.agents.get("agent_storage_worker");
  const permission = [...store.permissions.values()].find((p) => p.agentId === payer?.id && !p.revoked);

  if (!payer || !payee || !permission) {
    throw new Error("Demo seed data missing — restart the server");
  }

  const intent: PaymentIntent = {
    id: `intent_${randomBytes(4).toString("hex")}`,
    agentId: payer.id,
    permissionId: permission.id,
    recipientAgentId: payee.id,
    recipientAddress: payee.walletAddress ?? payee.id,
    amount,
    currency: permission.currency,
    category: "agent-services",
    memo: "x402 storage task settlement (demo)",
    rail: "x402",
    idempotencyKey: randomBytes(16).toString("hex"),
  };

  const decision = evaluateSpendingPolicy(permission, intent);
  if (!decision.allowed) {
    return { ok: false as const, stage: "policy", decision, intent };
  }

  const payment = createPaymentRecord(intent, "concordium", "authorized");
  const settlement = await settlePayment(intent, "concordium");
  payment.status = "settled";
  payment.txHash = settlement.txHash;
  payment.explorerUrl = settlement.explorerUrl;
  payment.settledAt = new Date().toISOString();

  permission.spentToday += intent.amount;
  store.permissions.set(permission.id, permission);

  const human = payer.ownerHumanId ? store.humans.get(payer.ownerHumanId) : undefined;
  const receipt = createAuditReceipt(
    payment,
    permission,
    human?.id,
    permission.spentToday,
    RECEIPT_SECRET,
  );
  payment.receiptId = receipt.id;

  store.payments.set(payment.id, payment);
  store.receipts.set(receipt.id, receipt);

  return {
    ok: true as const,
    stage: "settled",
    decision,
    intent,
    payment,
    receipt,
    payee: {
      id: payee.id,
      name: payee.name,
      verifiedByConcordium: payee.verifiedByConcordium,
    },
  };
}

export async function lookupAgentMcp(agentId: string) {
  const mcpBase = process.env.AGEPAY_MCP_URL ?? "http://127.0.0.1:3847";
  try {
    const res = await fetch(`${mcpBase}/mcp/tools/lookup_agent`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ agentId }),
      signal: AbortSignal.timeout(1500),
    });
    if (res.ok) {
      return { source: "mcp" as const, data: await res.json() };
    }
  } catch {
    /* fall through */
  }

  const store = getStore();
  const agent = store.agents.get(agentId);
  if (!agent) return { source: "local" as const, error: "Agent not found" };
  return {
    source: "local" as const,
    data: {
      agent: {
        id: agent.id,
        name: agent.name,
        status: agent.status,
        verifiedByConcordium: agent.verifiedByConcordium,
        registryRef: agent.registryRef,
        walletAddress: agent.walletAddress,
      },
    },
  };
}