import { randomBytes } from "node:crypto";
import { concordiumExplorerTxUrl } from "../concordium/explorer";
import type { ChainAdapter, ChainBroadcastStatus, PaymentIntent, PaymentRecord } from "../types";

export type SettlementResult = {
  status: ChainBroadcastStatus;
  txHash?: string;
  explorerUrl?: string;
  adapter: ChainAdapter;
  detail: string;
};

/**
 * Concordium settlement is intentionally inert until a signer submits a
 * sponsored x402 transfer. This function never invents a transaction hash.
 */
export async function settlePayment(
  _intent: PaymentIntent,
  adapter: ChainAdapter,
): Promise<SettlementResult> {
  if (adapter === "concordium") {
    return {
      status: "not_broadcast",
      adapter,
      detail:
        "No Concordium signer is configured. The policy decision is recorded. No testnet transaction was submitted.",
    };
  }

  return {
    status: "not_broadcast",
    adapter,
    detail: `Adapter "${adapter}" is not wired to a node. No transaction was submitted.`,
  };
}

export function explorerUrlFor(txHash: string): string {
  return concordiumExplorerTxUrl(txHash);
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
