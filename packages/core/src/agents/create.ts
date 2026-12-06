import { randomBytes } from "node:crypto";
import type { AgePayStore } from "../store/memory";
import type { AgentRecord, SpendingPermission } from "../types";

export type CreateAgentInput = {
  name: string;
  description: string;
  category: string;
  purpose: string;
  capabilities: string[];
  ownerHumanId?: string;
  maxPerTransaction?: number;
  maxPerDay?: number;
  maxPerMonth?: number;
  humanApprovalAbove?: number | null;
  allowedRecipients?: string[];
  allowedCategories?: string[];
  expiresInDays?: number;
};

function uid(prefix: string) {
  return `${prefix}_${randomBytes(6).toString("hex")}`;
}

export function createOwnedAgent(
  store: AgePayStore,
  input: CreateAgentInput,
): { ok: true; agent: AgentRecord; permission?: SpendingPermission } | { ok: false; error: string } {
  const name = input.name.trim();
  const description = input.description.trim();
  if (name.length < 2) return { ok: false, error: "Name the agent." };
  if (description.length < 8) return { ok: false, error: "Add a short description of what the agent does." };
  const human = input.ownerHumanId
    ? store.humans.get(input.ownerHumanId)
    : store.humans.get("human_demo_owner") ?? [...store.humans.values()][0];
  if (!human) return { ok: false, error: "No owner account is available." };

  const spends = input.category !== "data-provider";
  const maxPerTransaction = input.maxPerTransaction ?? 5;
  const maxPerDay = input.maxPerDay ?? 20;
  const maxPerMonth = input.maxPerMonth ?? 100;
  if (spends) {
    if (!(maxPerTransaction > 0) || !(maxPerDay > 0) || maxPerTransaction > maxPerDay) {
      return { ok: false, error: "Per-transaction limit must be positive and cannot exceed the daily limit." };
    }
    if (maxPerMonth < maxPerDay) {
      return { ok: false, error: "Monthly limit cannot be below the daily limit." };
    }
  }

  const now = new Date();
  const agent: AgentRecord = {
    id: uid("agent"),
    name,
    description,
    ownerHumanId: human.id,
    verifiedByConcordium: false,
    verificationSource: "none",
    status: "pending",
    category: input.category,
    purpose: input.purpose.trim(),
    capabilities: input.capabilities.map((item) => item.trim()).filter(Boolean),
    aliases: [name.toLowerCase()],
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };
  store.agents.set(agent.id, agent);

  let permission: SpendingPermission | undefined;
  if (spends) {
    const expires = new Date(now);
    expires.setDate(expires.getDate() + (input.expiresInDays ?? 7));
    permission = {
      id: uid("perm"),
      agentId: agent.id,
      ownerLabel: human.displayName,
      maxPerTransaction,
      maxPerDay,
      spentToday: 0,
      maxPerMonth,
      spentThisMonth: 0,
      currency: "CCD",
      allowedTokens: ["CCD"],
      allowedRecipients: input.allowedRecipients ?? [],
      allowedCategories: input.allowedCategories ?? ["research-data"],
      humanApprovalAbove: input.humanApprovalAbove === undefined ? 3 : input.humanApprovalAbove,
      agentToAgentAllowed: true,
      requireRegisteredRecipient: false,
      expiresAt: expires.toISOString(),
      revocable: true,
      revoked: false,
      signatureKind: "concordium-id",
      createdAt: now.toISOString(),
    };
    store.permissions.set(permission.id, permission);
  }

  store.recordEvent({
    type: "agent.created",
    agentId: agent.id,
    ownerRef: human.id,
    detail: {
      name: agent.name,
      category: agent.category ?? "",
      onChain: false,
    },
  });
  store.persist();
  return { ok: true, agent, permission };
}
