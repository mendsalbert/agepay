import { createHash } from "node:crypto";
import { concordiumExplorerTxUrl } from "../concordium/explorer";
import type { AuditReceipt, ChainAdapter, PaymentRecord, SpendingPermission } from "../types";

export function buildReceiptPayload(
  payment: PaymentRecord,
  permission: SpendingPermission,
  humanOwnerId: string | undefined,
  spentAfter: number,
): Omit<AuditReceipt, "id" | "signature" | "createdAt"> {
  return {
    paymentId: payment.id,
    agentId: payment.intent.agentId,
    humanOwnerId,
    amount: payment.intent.amount,
    currency: payment.intent.currency,
    recipient: payment.intent.recipientAddress,
    policySnapshot: {
      permissionId: permission.id,
      maxPerTransaction: permission.maxPerTransaction,
      maxPerDay: permission.maxPerDay,
      spentAfter,
    },
    chainEvidence: payment.txHash
      ? {
          adapter: payment.adapter,
          txHash: payment.txHash,
          explorerUrl: payment.explorerUrl,
        }
      : undefined,
  };
}

export function signReceiptPayload(
  payload: Omit<AuditReceipt, "id" | "signature" | "createdAt">,
  secret: string,
): string {
  const body = JSON.stringify(payload);
  return createHash("sha256").update(`${secret}:${body}`).digest("hex");
}

export function createAuditReceipt(
  payment: PaymentRecord,
  permission: SpendingPermission,
  humanOwnerId: string | undefined,
  spentAfter: number,
  secret: string,
): AuditReceipt {
  const payload = buildReceiptPayload(payment, permission, humanOwnerId, spentAfter);
  const createdAt = new Date().toISOString();
  const signature = signReceiptPayload(payload, secret);
  const id = `rcpt_${signature.slice(0, 16)}`;
  return { id, ...payload, createdAt, signature };
}

export function verifyReceipt(receipt: AuditReceipt, secret: string): boolean {
  const { id: _id, signature, createdAt: _createdAt, ...payload } = receipt;
  const expected = signReceiptPayload(payload, secret);
  return expected === signature;
}

export function defaultExplorerUrl(adapter: ChainAdapter, txHash: string): string | undefined {
  if (adapter === "concordium") {
    return concordiumExplorerTxUrl(txHash);
  }
  if (adapter === "celo") {
    return `https://celoscan.io/tx/${txHash}`;
  }
  return undefined;
}