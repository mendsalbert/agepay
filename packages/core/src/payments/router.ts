import { createHash, randomBytes } from "node:crypto";
import type { ChainAdapter, PaymentIntent, PaymentRecord } from "../types";
import { defaultExplorerUrl } from "../audit/receipts";

export type SettlementResult = {
  txHash: string;
  explorerUrl?: string;
  adapter: ChainAdapter;
};

export async function settlePayment(
  intent: PaymentIntent,
  adapter: ChainAdapter,
): Promise<SettlementResult> {
  if (adapter === "simulated") {
    const txHash = createHash("sha256")
      .update(`${intent.idempotencyKey}:${intent.amount}:${Date.now()}`)
      .digest("hex")
      .slice(0, 64);
    return { txHash, adapter, explorerUrl: undefined };
  }

  if (adapter === "concordium") {
    const txHash = `ccd_${randomBytes(32).toString("hex")}`;
    return {
      txHash,
      adapter,
      explorerUrl: defaultExplorerUrl("concordium", txHash),
    };
  }

  const txHash = `0x${randomBytes(32).toString("hex")}`;
  return { txHash, adapter, explorerUrl: defaultExplorerUrl(adapter, txHash) };
}

export function createPaymentRecord(
  intent: PaymentIntent,
  adapter: ChainAdapter,
  status: PaymentRecord["status"] = "pending",
): PaymentRecord {
  return {
    id: `pay_${randomBytes(8).toString("hex")}`,
    intent,
    status,
    adapter,
    createdAt: new Date().toISOString(),
  };
}