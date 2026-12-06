import type { PaymentIntent, PolicyDecision, PolicyVerdict, SpendingPermission } from "../types";

export type PolicyEvaluationInput = {
  now?: Date;
  /** Overrides permission.spentToday when the caller has a fresher aggregate. */
  spentToday?: number;
  spentThisWeek?: number;
  spentThisMonth?: number;
  /** A person approved this proposal. Limits, revocation, and expiry still apply. */
  humanApproved?: boolean;
  /** Idempotency keys that already produced an authorisation or rejection. */
  consumedIdempotencyKeys?: ReadonlySet<string>;
  /** Set when the caller has confirmed the recipient on the Concordium agent registry. */
  recipientRegistered?: boolean;
};

const LIMIT_REJECTION =
  "Transaction rejected: Requested amount exceeds the agent's authorised transaction limit.";

function decision(verdict: PolicyVerdict, reasons: string[]): PolicyDecision {
  return { verdict, allowed: verdict === "APPROVED", reasons };
}

export function evaluateSpendingPolicy(
  permission: SpendingPermission,
  intent: PaymentIntent,
  input: PolicyEvaluationInput | Date = {},
): PolicyDecision {
  const options: PolicyEvaluationInput = input instanceof Date ? { now: input } : input;
  const now = options.now ?? new Date();

  if (permission.suspended || permission.revoked) {
    return decision("REVOKED", [
      permission.suspended
        ? "Agent spending is suspended"
        : "Delegation has been revoked",
    ]);
  }

  if (permission.agentId !== intent.agentId) {
    return decision("REJECTED", ["Payment agent does not match delegation"]);
  }

  if (permission.id !== intent.permissionId) {
    return decision("REJECTED", ["Wrong spending permission for this payment"]);
  }

  const expires = new Date(permission.expiresAt);
  if (Number.isNaN(expires.getTime()) || expires <= now) {
    return decision("EXPIRED", ["Delegation has expired"]);
  }

  if (
    options.consumedIdempotencyKeys?.has(intent.idempotencyKey) &&
    intent.idempotencyKey.length > 0
  ) {
    return decision("REJECTED", ["Duplicate authorisation request"]);
  }

  if (!(intent.amount > 0) || !Number.isFinite(intent.amount)) {
    return decision("REJECTED", ["Amount must be a positive number"]);
  }

  const allowedTokens = permission.allowedTokens ?? [];
  if (allowedTokens.length > 0 && !allowedTokens.includes(intent.currency)) {
    return decision("REJECTED", [
      `Token ${intent.currency} is not on the agent's allowlist`,
    ]);
  }

  if (intent.currency !== permission.currency && allowedTokens.length === 0) {
    return decision("REJECTED", [
      `Token ${intent.currency} does not match the permission currency ${permission.currency}`,
    ]);
  }

  if (intent.amount > permission.maxPerTransaction) {
    return decision("REJECTED", [
      LIMIT_REJECTION,
      `Requested ${intent.amount} ${intent.currency}; maximum is ${permission.maxPerTransaction} ${permission.currency}.`,
    ]);
  }

  const spentToday = options.spentToday ?? permission.spentToday;
  const projectedDaily = spentToday + intent.amount;
  if (projectedDaily > permission.maxPerDay) {
    return decision("REJECTED", [
      `Transaction rejected: daily spending limit exceeded (${projectedDaily} > ${permission.maxPerDay} ${permission.currency}).`,
    ]);
  }

  if (permission.maxPerWeek != null) {
    const spentWeek = options.spentThisWeek ?? permission.spentThisWeek ?? 0;
    const projectedWeek = spentWeek + intent.amount;
    if (projectedWeek > permission.maxPerWeek) {
      return decision("REJECTED", [
        `Transaction rejected: weekly spending limit exceeded (${projectedWeek} > ${permission.maxPerWeek} ${permission.currency}).`,
      ]);
    }
  }

  if (permission.maxPerMonth != null) {
    const spentMonth = options.spentThisMonth ?? permission.spentThisMonth ?? 0;
    const projectedMonth = spentMonth + intent.amount;
    if (projectedMonth > permission.maxPerMonth) {
      return decision("REJECTED", [
        `Transaction rejected: monthly spending limit exceeded (${projectedMonth} > ${permission.maxPerMonth} ${permission.currency}).`,
      ]);
    }
  }

  if (
    permission.allowedRecipients.length > 0 &&
    !permission.allowedRecipients.includes(intent.recipientAgentId) &&
    !permission.allowedRecipients.includes(intent.recipientAddress)
  ) {
    return decision("REJECTED", ["Recipient is not on the approved list"]);
  }

  if (permission.requireRegisteredRecipient && options.recipientRegistered !== true) {
    return decision("REJECTED", [
      "Recipient is not confirmed as a registered Concordium agent",
    ]);
  }

  if (
    permission.allowedCategories.length > 0 &&
    !permission.allowedCategories.includes(intent.category)
  ) {
    return decision("REJECTED", ["Transaction category is not permitted"]);
  }

  if (permission.agentToAgentAllowed === false && intent.rail === "x402") {
    return decision("REJECTED", ["Agent-to-agent payments are not permitted"]);
  }

  if (
    permission.humanApprovalAbove != null &&
    intent.amount > permission.humanApprovalAbove &&
    options.humanApproved !== true
  ) {
    return decision("REQUIRES_HUMAN_APPROVAL", [
      `Human approval required: ${intent.amount} ${intent.currency} is above the unattended threshold of ${permission.humanApprovalAbove} ${permission.currency}.`,
    ]);
  }

  return decision("APPROVED", [
    "Within per-transaction limit",
    "Within daily spending limit",
    permission.maxPerWeek != null ? "Within weekly spending limit" : "No weekly limit configured",
    permission.maxPerMonth != null ? "Within monthly spending limit" : "No monthly limit configured",
    options.humanApproved ? "Human approval recorded" : "Within the unattended approval threshold",
    "Recipient and category permitted",
    "Delegation active and unexpired",
  ]);
}
