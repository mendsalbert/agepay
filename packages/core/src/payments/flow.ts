import { randomBytes } from "node:crypto";
import type { AgePayStore } from "../store/memory";
import type { PaymentIntent, PaymentRecord, PolicyDecision, SpendingPermission } from "../types";
import { createAuditReceipt } from "../audit/receipts";
import { evaluateSpendingPolicy } from "../policy/engine";
import { interpretPaymentInstruction } from "../agent/interpret";
import { ccdToMicro, paymentMemo } from "./money";
import { createPaymentRecord, explorerUrlFor } from "./router";
import {
  describeSigner,
  explorerUrlForHash,
  submitCcdTransfer,
  verifyFinalizedTransfer,
  type TransferCheck,
} from "../concordium/chain";

export type ToolTrace = {
  tool: string;
  detail: string;
};

export type FlowResult = {
  ok: boolean;
  stage: string;
  replayed: boolean;
  trace: ToolTrace[];
  decision?: PolicyDecision;
  payment?: PaymentRecord;
  receiptId?: string;
  understanding?: ReturnType<typeof interpretPaymentInstruction>;
};

const AUTHORISATION_MS = 15 * 60 * 1000;

function activePermission(store: AgePayStore, agentId: string, permissionId?: string) {
  if (permissionId) return store.permissions.get(permissionId);
  return [...store.permissions.values()].find(
    (item) => item.agentId === agentId && !item.revoked && !item.suspended,
  );
}

function statusFor(decision: PolicyDecision): PaymentRecord["status"] {
  if (decision.verdict === "REQUIRES_HUMAN_APPROVAL") return "awaiting_approval";
  if (decision.verdict === "APPROVED") return "authorized";
  return "rejected";
}

function isAccountAddress(value: string): boolean {
  return /^[1-9A-HJ-NP-Za-km-z]{48,60}$/.test(value);
}

/** Fill a missing payer from the wallet that will sign, and refuse a mismatched pair. */
export function bindPaymentSender(payment: PaymentRecord, sender: string | undefined): string | undefined {
  if (sender && isAccountAddress(sender)) {
    if (
      payment.intent.senderAddress &&
      isAccountAddress(payment.intent.senderAddress) &&
      payment.intent.senderAddress !== sender
    ) {
      return "This payment was authorised for a different Concordium account.";
    }
    payment.intent.senderAddress = sender;
  }
  if (!isAccountAddress(payment.intent.senderAddress ?? "") || !isAccountAddress(payment.intent.recipientAddress)) {
    return "Sender and recipient must be Concordium account addresses before a hash can be confirmed.";
  }
  return undefined;
}

export function authorisePayment(
  store: AgePayStore,
  input: {
    agentId: string;
    recipientAgentId: string;
    recipientAddress: string;
    amount: number;
    currency?: string;
    category: string;
    purpose: string;
    permissionId?: string;
    idempotencyKey?: string;
    rail?: PaymentIntent["rail"];
    humanApproved?: boolean;
    trace?: ToolTrace[];
  },
  secret: string,
): FlowResult {
  const trace = input.trace ?? [];
  const payer = store.agents.get(input.agentId);
  if (!payer) {
    return { ok: false, stage: "rejected", replayed: false, trace, understanding: undefined };
  }
  const permission = activePermission(store, payer.id, input.permissionId);
  trace.push({
    tool: "get_spending_permissions",
    detail: permission
      ? `${permission.id} max ${permission.maxPerTransaction} ${permission.currency}`
      : "No active spending permission",
  });
  if (!permission) {
    store.recordEvent({
      type: "payment.rejected",
      agentId: payer.id,
      ownerRef: payer.ownerHumanId,
      detail: { reason: "No active spending permission" },
    });
    return {
      ok: false,
      stage: "rejected",
      replayed: false,
      trace,
      decision: { verdict: "REJECTED", allowed: false, reasons: ["No active spending permission"] },
    };
  }

  const key = input.idempotencyKey && input.idempotencyKey.length > 0
    ? input.idempotencyKey
    : randomBytes(16).toString("hex");
  const existingId = store.idempotency.get(key);
  if (existingId) {
    const existing = store.payments.get(existingId);
    trace.push({ tool: "check_payment_authorisation", detail: "Duplicate authorisation request" });
    return {
      ok: existing?.status === "authorized" || existing?.status === "settled",
      stage: "idempotent",
      replayed: true,
      trace,
      decision: {
        verdict: existing?.policyVerdict ?? "REJECTED",
        allowed: existing?.status === "authorized" || existing?.status === "settled",
        reasons: ["Duplicate authorisation request"],
      },
      payment: existing,
      receiptId: existing?.receiptId,
    };
  }

  const recipient = store.agents.get(input.recipientAgentId);
  const intent: PaymentIntent = {
    id: `intent_${randomBytes(4).toString("hex")}`,
    agentId: payer.id,
    permissionId: permission.id,
    recipientAgentId: input.recipientAgentId,
    recipientAddress: input.recipientAddress,
    senderAddress: payer.walletAddress,
    amount: input.amount,
    currency: input.currency ?? permission.currency,
    category: input.category,
    memo: input.purpose,
    rail: input.rail ?? "direct",
    idempotencyKey: key,
  };
  trace.push({
    tool: "propose_payment",
    detail: `${intent.amount} ${intent.currency} to ${intent.recipientAddress || intent.recipientAgentId}`,
  });

  const decision = evaluateSpendingPolicy(permission, intent, {
    consumedIdempotencyKeys: new Set(store.idempotency.keys()),
    recipientRegistered: permission.requireRegisteredRecipient
      ? recipient?.verifiedByConcordium === true
      : true,
    humanApproved: input.humanApproved,
  });
  trace.push({
    tool: "check_payment_authorisation",
    detail: `${decision.verdict}: ${decision.reasons[0] ?? ""}`,
  });

  const payment = createPaymentRecord(intent, "concordium", statusFor(decision));
  payment.policyVerdict = decision.verdict;
  payment.expectedMemo = paymentMemo(payment.id);
  payment.chainStatus = "not_broadcast";
  payment.chainDetail = decision.allowed
    ? "Authorised. No Concordium transaction has been submitted yet."
    : "Blocked before execution. No Concordium transaction was created.";
  if (!decision.allowed) payment.error = decision.reasons[0];
  if (decision.allowed) payment.authorisedUntil = new Date(Date.now() + AUTHORISATION_MS).toISOString();

  const human = payer.ownerHumanId ? store.humans.get(payer.ownerHumanId) : undefined;
  const receipt = createAuditReceipt(payment, permission, human?.id, permission.spentToday, secret);
  payment.receiptId = receipt.id;
  store.payments.set(payment.id, payment);
  store.receipts.set(receipt.id, receipt);
  store.idempotency.set(key, payment.id);
  store.recordEvent({
    type: decision.allowed ? "payment.authorised" : "payment.rejected",
    agentId: payer.id,
    ownerRef: payer.ownerHumanId,
    permissionId: permission.id,
    authorisation: decision.verdict,
    detail: {
      amount: intent.amount,
      currency: intent.currency,
      recipient: intent.recipientAddress || intent.recipientAgentId,
      reason: decision.reasons[0] ?? "",
    },
  });
  store.persist();
  return {
    ok: decision.allowed,
    stage: decision.verdict,
    replayed: false,
    trace,
    decision,
    payment,
    receiptId: receipt.id,
  };
}

export function runFinancialInstruction(
  store: AgePayStore,
  input: { agentId: string; instruction: string; idempotencyKey?: string; permissionId?: string },
  secret: string,
): FlowResult {
  const trace: ToolTrace[] = [];
  const payer = store.agents.get(input.agentId);
  trace.push({
    tool: "get_agent_identity",
    detail: payer ? `${payer.name} verified=${payer.verifiedByConcordium}` : "Agent not found",
  });
  if (!payer) {
    return { ok: false, stage: "rejected", replayed: false, trace };
  }
  const understanding = interpretPaymentInstruction(input.instruction, [...store.agents.values()]);
  trace.push({
    tool: "verify_recipient",
    detail: understanding.ok
      ? `${understanding.recipientName} ${understanding.recipientAddress || "(no account yet)"}`
      : understanding.reason,
  });
  if (!understanding.ok) {
    store.recordEvent({
      type: "instruction.unparsed",
      agentId: payer.id,
      ownerRef: payer.ownerHumanId,
      detail: { reason: understanding.reason },
    });
    store.persist();
    return { ok: false, stage: "needs_clarification", replayed: false, trace, understanding };
  }
  return authorisePayment(
    store,
    {
      agentId: payer.id,
      recipientAgentId: understanding.recipientAgentId,
      recipientAddress: understanding.recipientAddress,
      amount: understanding.amount,
      category: understanding.category,
      purpose: understanding.purpose,
      idempotencyKey: input.idempotencyKey,
      permissionId: input.permissionId,
      trace,
    },
    secret,
  );
}

export async function executeAuthorisedPayment(
  store: AgePayStore,
  paymentId: string,
  secret: string,
): Promise<FlowResult> {
  const payment = store.payments.get(paymentId);
  if (!payment) return { ok: false, stage: "rejected", replayed: false, trace: [] };
  const gate = recheck(store, payment);
  if (!gate.ok || !gate.permission || !gate.decision) {
    store.persist();
    return { ok: false, stage: gate.decision?.verdict ?? "rejected", replayed: false, trace: [], decision: gate.decision, payment };
  }
  if (!payment.intent.senderAddress || !isAccountAddress(payment.intent.senderAddress)) {
    payment.chainDetail = "The paying agent has no Concordium account. Connect a wallet before execution.";
    store.payments.set(payment.id, payment);
    store.persist();
    return { ok: false, stage: "authorized", replayed: false, trace: [], decision: gate.decision, payment };
  }
  if (!isAccountAddress(payment.intent.recipientAddress)) {
    payment.chainDetail = "The recipient is not a Concordium account address. No transaction was submitted.";
    store.payments.set(payment.id, payment);
    store.persist();
    return { ok: false, stage: "authorized", replayed: false, trace: [], decision: gate.decision, payment };
  }
  const signer = describeSigner();
  if (!signer.configured || signer.address !== payment.intent.senderAddress) {
    payment.chainDetail = signer.configured
      ? "The configured wallet export is a different account from the agent wallet. Sign this payment in the browser wallet instead."
      : "No server signer is configured. Sign this payment in the Concordium browser wallet.";
    store.payments.set(payment.id, payment);
    store.persist();
    return { ok: false, stage: "authorized", replayed: false, trace: [], decision: gate.decision, payment };
  }
  const memo = payment.expectedMemo ?? paymentMemo(payment.id);
  const submitted = await submitCcdTransfer({
    recipient: payment.intent.recipientAddress,
    microCcd: ccdToMicro(payment.intent.amount),
    memo,
  });
  return applyChainResult(store, payment, gate.permission, submitted.txHash, submitted.check, secret);
}

export async function confirmObservedPayment(
  store: AgePayStore,
  paymentId: string,
  txHash: string,
  secret: string,
  signer?: string,
): Promise<FlowResult> {
  const payment = store.payments.get(paymentId);
  if (!payment) return { ok: false, stage: "rejected", replayed: false, trace: [] };
  if (payment.status === "settled" && payment.txHash === txHash) {
    return { ok: true, stage: "finalized", replayed: true, trace: [], payment };
  }
  const gate = recheck(store, payment);
  if (!gate.ok || !gate.permission || !gate.decision) {
    store.persist();
    return { ok: false, stage: gate.decision?.verdict ?? "rejected", replayed: false, trace: [], decision: gate.decision, payment };
  }
  const partyError = bindPaymentSender(payment, signer);
  if (partyError) {
    payment.chainDetail = partyError;
    payment.status = "authorized";
    store.payments.set(payment.id, payment);
    store.persist();
    return { ok: false, stage: "authorized", replayed: false, trace: [], decision: gate.decision, payment };
  }
  const senderAddress = payment.intent.senderAddress;
  if (!senderAddress) {
    payment.chainDetail = "Sender and recipient must be Concordium account addresses before a hash can be confirmed.";
    payment.status = "authorized";
    store.payments.set(payment.id, payment);
    store.persist();
    return { ok: false, stage: "authorized", replayed: false, trace: [], decision: gate.decision, payment };
  }
  const payer = store.agents.get(payment.intent.agentId);
  if (payer && !payer.walletAddress) {
    payer.walletAddress = senderAddress;
    store.agents.set(payer.id, payer);
  }
  const check = await verifyFinalizedTransfer({
    txHash,
    recipient: payment.intent.recipientAddress,
    microCcd: ccdToMicro(payment.intent.amount),
    sender: senderAddress,
    memo: payment.expectedMemo ?? paymentMemo(payment.id),
  });
  return applyChainResult(store, payment, gate.permission, txHash, check, secret);
}

export function approvePayment(store: AgePayStore, paymentId: string, secret: string, accept: boolean): FlowResult {
  const payment = store.payments.get(paymentId);
  if (!payment) return { ok: false, stage: "rejected", replayed: false, trace: [] };
  if (payment.status !== "awaiting_approval") {
    return { ok: false, stage: payment.status, replayed: false, trace: [], payment };
  }
  if (!accept) {
    payment.status = "rejected";
    payment.policyVerdict = "REJECTED";
    payment.error = "Human rejected the payment.";
    payment.chainStatus = "not_broadcast";
    payment.chainDetail = "Human rejected the payment. No Concordium transaction was created.";
    store.payments.set(payment.id, payment);
    store.recordEvent({
      type: "payment.human_rejected",
      agentId: payment.intent.agentId,
      permissionId: payment.intent.permissionId,
      authorisation: "REJECTED",
      detail: { paymentId: payment.id },
    });
    store.persist();
    return {
      ok: false,
      stage: "REJECTED",
      replayed: false,
      trace: [],
      decision: { verdict: "REJECTED", allowed: false, reasons: ["Human rejected the payment."] },
      payment,
    };
  }
  const permission = store.permissions.get(payment.intent.permissionId);
  if (!permission) return { ok: false, stage: "rejected", replayed: false, trace: [], payment };
  const recipient = store.agents.get(payment.intent.recipientAgentId);
  const decision = evaluateSpendingPolicy(permission, payment.intent, {
    recipientRegistered: permission.requireRegisteredRecipient ? recipient?.verifiedByConcordium === true : true,
    humanApproved: true,
  });
  payment.policyVerdict = decision.verdict;
  if (!decision.allowed) {
    payment.status = decision.verdict === "REQUIRES_HUMAN_APPROVAL" ? "awaiting_approval" : "rejected";
    payment.error = decision.reasons[0];
    payment.chainDetail = "Human approval did not override revocation, expiry, or spending limits.";
    store.payments.set(payment.id, payment);
    store.persist();
    return { ok: false, stage: decision.verdict, replayed: false, trace: [], decision, payment };
  }
  payment.status = "authorized";
  payment.error = undefined;
  payment.authorisedUntil = new Date(Date.now() + AUTHORISATION_MS).toISOString();
  payment.chainStatus = "not_broadcast";
  payment.chainDetail = "Human approved the payment. No Concordium transaction has been submitted yet.";
  const payer = store.agents.get(payment.intent.agentId);
  const human = payer?.ownerHumanId ? store.humans.get(payer.ownerHumanId) : undefined;
  const receipt = createAuditReceipt(payment, permission, human?.id, permission.spentToday, secret);
  payment.receiptId = receipt.id;
  store.receipts.set(receipt.id, receipt);
  store.payments.set(payment.id, payment);
  store.recordEvent({
    type: "payment.human_approved",
    agentId: payment.intent.agentId,
    ownerRef: payer?.ownerHumanId,
    permissionId: permission.id,
    authorisation: "APPROVED",
    detail: { paymentId: payment.id, amount: payment.intent.amount },
  });
  store.persist();
  return { ok: true, stage: "APPROVED", replayed: false, trace: [], decision, payment, receiptId: receipt.id };
}

export function revokePermission(store: AgePayStore, permissionId: string): SpendingPermission | undefined {
  const permission = store.permissions.get(permissionId);
  if (!permission) return undefined;
  permission.revoked = true;
  store.permissions.set(permission.id, permission);
  for (const payment of store.payments.values()) {
    if (payment.intent.permissionId !== permission.id) continue;
    if (payment.chainStatus === "submitted" || payment.chainStatus === "finalized") continue;
    if (payment.status !== "authorized" && payment.status !== "awaiting_approval") continue;
    payment.status = "rejected";
    payment.policyVerdict = "REVOKED";
    payment.chainStatus = "not_broadcast";
    payment.error = "Spending permission was revoked before this payment was submitted.";
    payment.chainDetail = payment.error;
    store.payments.set(payment.id, payment);
  }
  store.recordEvent({
    type: "permission.revoked",
    agentId: permission.agentId,
    permissionId: permission.id,
    authorisation: "REVOKED",
    detail: { owner: permission.ownerLabel },
  });
  store.persist();
  return permission;
}

function recheck(store: AgePayStore, payment: PaymentRecord): {
  ok: boolean;
  permission?: SpendingPermission;
  decision?: PolicyDecision;
} {
  if (payment.status === "settled") return { ok: false };
  if (payment.status !== "authorized") {
    payment.chainDetail = "Only an authorised payment can be executed.";
    return { ok: false };
  }
  if (payment.authorisedUntil && new Date(payment.authorisedUntil).getTime() <= Date.now()) {
    payment.status = "failed";
    payment.chainStatus = "not_broadcast";
    payment.chainDetail = "Authorisation expired before execution. Submit a new payment.";
    store.payments.set(payment.id, payment);
    return { ok: false, decision: { verdict: "EXPIRED", allowed: false, reasons: [payment.chainDetail] } };
  }
  const permission = store.permissions.get(payment.intent.permissionId);
  if (!permission) return { ok: false };
  const recipient = store.agents.get(payment.intent.recipientAgentId);
  const decision = evaluateSpendingPolicy(permission, payment.intent, {
    recipientRegistered: permission.requireRegisteredRecipient ? recipient?.verifiedByConcordium === true : true,
    humanApproved: true,
  });
  if (!decision.allowed) {
    payment.status = "rejected";
    payment.policyVerdict = decision.verdict;
    payment.error = decision.reasons[0];
    payment.chainStatus = "not_broadcast";
    payment.chainDetail = "Authorisation is no longer valid. No new Concordium transaction was submitted.";
    store.payments.set(payment.id, payment);
    store.recordEvent({
      type: "payment.blocked",
      agentId: payment.intent.agentId,
      permissionId: permission.id,
      authorisation: decision.verdict,
      detail: { paymentId: payment.id, reason: decision.reasons[0] ?? "" },
    });
    return { ok: false, permission, decision };
  }
  return { ok: true, permission, decision };
}

function applyChainResult(
  store: AgePayStore,
  payment: PaymentRecord,
  permission: SpendingPermission,
  txHash: string,
  check: TransferCheck,
  secret: string,
): FlowResult {
  payment.txHash = txHash;
  payment.explorerUrl = explorerUrlForHash(txHash);
  payment.chainStatus = check.status === "not_broadcast" ? "not_broadcast" : check.status;
  payment.chainDetail = check.detail;
  if (check.ok && check.status === "finalized") {
    payment.status = "settled";
    payment.settledAt = new Date().toISOString();
    permission.spentToday += payment.intent.amount;
    if (permission.spentThisWeek != null || permission.maxPerWeek != null) {
      permission.spentThisWeek = (permission.spentThisWeek ?? 0) + payment.intent.amount;
    }
    if (permission.spentThisMonth != null || permission.maxPerMonth != null) {
      permission.spentThisMonth = (permission.spentThisMonth ?? 0) + payment.intent.amount;
    }
    store.permissions.set(permission.id, permission);
  } else if (check.status === "failed") {
    payment.status = "failed";
    payment.error = check.detail;
  }
  const payer = store.agents.get(payment.intent.agentId);
  const human = payer?.ownerHumanId ? store.humans.get(payer.ownerHumanId) : undefined;
  const receipt = createAuditReceipt(payment, permission, human?.id, permission.spentToday, secret);
  payment.receiptId = receipt.id;
  store.receipts.set(receipt.id, receipt);
  store.payments.set(payment.id, payment);
  store.recordEvent({
    type: check.ok ? "payment.settled" : "payment.chain",
    agentId: payment.intent.agentId,
    ownerRef: payer?.ownerHumanId,
    permissionId: permission.id,
    authorisation: check.ok ? "APPROVED" : payment.policyVerdict,
    txHash,
    detail: { status: check.status, detail: check.detail },
  });
  store.persist();
  return {
    ok: check.ok,
    stage: check.status,
    replayed: false,
    trace: [{ tool: "execute_payment", detail: check.detail }],
    payment,
    receiptId: receipt.id,
  };
}

export function localExplorer(txHash: string): string {
  return explorerUrlFor(txHash);
}
