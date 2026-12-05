import type { PaymentIntent, PolicyDecision, SpendingPermission } from "../types";

export function evaluateSpendingPolicy(
  permission: SpendingPermission,
  intent: PaymentIntent,
  now = new Date(),
): PolicyDecision {
  const reasons: string[] = [];

  if (permission.revoked) {
    return { allowed: false, reasons: ["Delegation has been revoked"] };
  }

  if (permission.agentId !== intent.agentId) {
    return { allowed: false, reasons: ["Payment agent does not match delegation"] };
  }

  if (permission.id !== intent.permissionId) {
    return { allowed: false, reasons: ["Wrong spending permission for this payment"] };
  }

  const expires = new Date(permission.expiresAt);
  if (Number.isNaN(expires.getTime()) || expires <= now) {
    return { allowed: false, reasons: ["Delegation has expired"] };
  }

  if (intent.amount <= 0) {
    return { allowed: false, reasons: ["Amount must be positive"] };
  }

  if (intent.amount > permission.maxPerTransaction) {
    return {
      allowed: false,
      reasons: [
        `Amount ${intent.amount} exceeds per-transaction limit ${permission.maxPerTransaction}`,
      ],
    };
  }

  const projectedDaily = permission.spentToday + intent.amount;
  if (projectedDaily > permission.maxPerDay) {
    return {
      allowed: false,
      reasons: [
        `Daily limit exceeded (${projectedDaily} > ${permission.maxPerDay} ${permission.currency})`,
      ],
    };
  }

  if (
    permission.allowedRecipients.length > 0 &&
    !permission.allowedRecipients.includes(intent.recipientAgentId) &&
    !permission.allowedRecipients.includes(intent.recipientAddress)
  ) {
    return { allowed: false, reasons: ["Recipient is not on the approved list"] };
  }

  if (
    permission.allowedCategories.length > 0 &&
    !permission.allowedCategories.includes(intent.category)
  ) {
    return { allowed: false, reasons: ["Transaction category is not permitted"] };
  }

  reasons.push("Within per-transaction limit");
  reasons.push("Within daily limit");
  reasons.push("Recipient and category permitted");
  reasons.push("Delegation active and unexpired");

  return { allowed: true, reasons };
}