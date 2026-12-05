import { randomBytes } from "node:crypto";
import type {
  AgentRecord,
  AuditReceipt,
  HumanIdentity,
  PaymentRecord,
  SpendingPermission,
} from "../types";

function uid(prefix: string) {
  return `${prefix}_${randomBytes(6).toString("hex")}`;
}

export class AgePayStore {
  humans = new Map<string, HumanIdentity>();
  agents = new Map<string, AgentRecord>();
  permissions = new Map<string, SpendingPermission>();
  payments = new Map<string, PaymentRecord>();
  receipts = new Map<string, AuditReceipt>();

  seedDemo() {
    if (this.agents.size > 0) return;

    const now = new Date();
    const week = new Date(now);
    week.setDate(week.getDate() + 7);

    const human: HumanIdentity = {
      id: "human_demo_owner",
      displayName: "Demo Owner",
      concordiumIdentityRef: "concordium-id:demo-verified-human",
      verifiedAt: now.toISOString(),
    };
    this.humans.set(human.id, human);

    const payer: AgentRecord = {
      id: "agent_agepay",
      name: "AgePay Treasury Agent",
      description: "Executes delegated agent payments with policy checks.",
      ownerHumanId: human.id,
      registryRef: "concordium-registry:agepay-v0",
      verifiedByConcordium: true,
      status: "verified",
      walletAddress: "3AgePayDemoPayerAddressConcordiumTestnet",
      mcpEndpoint: "http://localhost:3847/mcp",
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    const payee: AgentRecord = {
      id: "agent_storage_worker",
      name: "Storage Worker Agent",
      description: "Receives x402 payments for storage tasks.",
      verifiedByConcordium: true,
      status: "verified",
      walletAddress: "3StorageWorkerDemoRecipientTestnet",
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    this.agents.set(payer.id, payer);
    this.agents.set(payee.id, payee);

    const permission: SpendingPermission = {
      id: uid("perm"),
      agentId: payer.id,
      ownerLabel: human.displayName,
      maxPerTransaction: 75,
      maxPerDay: 100,
      spentToday: 0,
      currency: "CCD",
      allowedRecipients: [payee.id, payee.walletAddress!],
      allowedCategories: ["agent-services", "storage"],
      expiresAt: week.toISOString(),
      revocable: true,
      revoked: false,
      signatureKind: "concordium-id",
      createdAt: now.toISOString(),
    };
    this.permissions.set(permission.id, permission);
  }
}

declare global {
  // eslint-disable-next-line no-var
  var __agePayStore: AgePayStore | undefined;
}

export function getStore(): AgePayStore {
  if (!globalThis.__agePayStore) {
    globalThis.__agePayStore = new AgePayStore();
    globalThis.__agePayStore.seedDemo();
  }
  return globalThis.__agePayStore;
}