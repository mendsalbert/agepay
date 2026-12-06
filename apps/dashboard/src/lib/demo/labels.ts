import type { ActivityType } from "./types";

export const CONCORDIUM = "Concordium testnet";
export const CELO = "Celo Sepolia";

export const ACTIVITY_LABEL: Record<ActivityType, string> = {
  "agent.registered": "Agent registered",
  "agent.paused": "Agent paused",
  "agent.resumed": "Agent resumed",
  "wallet.created": "Wallet created",
  "policy.updated": "Spending policy updated",
  "policy.paused": "Spending policy paused",
  "policy.revoked": "Spending policy revoked",
  "payment.requested": "Payment requested",
  "payment.approved": "Payment approved",
  "payment.executed": "Payment executed",
  "payment.rejected": "Transaction rejected",
};

export function statusLabel(status: string) {
  switch (status) {
    case "active":
      return "Active";
    case "paused":
      return "Paused";
    case "pending":
      return "Not registered";
    case "registered":
      return "Registered";
    case "verified":
      return "Verified";
    case "suspended":
      return "Suspended";
    case "authorized":
    case "authorised":
      return "Authorised";
    case "awaiting_approval":
      return "Needs approval";
    case "submitted":
      return "Submitted";
    case "finalized":
      return "Finalised";
    case "restricted":
      return "Restricted";
    case "settled":
      return "Settled";
    case "approved":
      return "Approved";
    case "rejected":
      return "Rejected";
    case "failed":
      return "Failed";
    case "revoked":
      return "Revoked";
    case "low":
      return "Low";
    case "medium":
      return "Medium";
    case "high":
      return "High";
    default:
      return status;
  }
}

export function statusTone(status: string): "ok" | "warn" | "danger" | "neutral" {
  switch (status) {
    case "active":
    case "settled":
    case "approved":
    case "authorized":
    case "verified":
    case "registered":
    case "finalized":
    case "low":
      return "ok";
    case "paused":
    case "pending":
    case "awaiting_approval":
    case "submitted":
    case "medium":
      return "warn";
    case "restricted":
    case "rejected":
    case "failed":
    case "revoked":
    case "suspended":
    case "high":
      return "danger";
    default:
      return "neutral";
  }
}
