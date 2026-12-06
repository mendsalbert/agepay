import { randomBytes } from "node:crypto";
import type {
  AgentRecord,
  AuditEvent,
  AuditReceipt,
  HumanIdentity,
  PaymentRecord,
  SpendingPermission,
} from "../types";
import { loadWorkspace, saveWorkspace } from "./sqlite";

export type AuthChallenge = {
  id: string;
  address: string;
  message: string;
  expiresAt: string;
  used: boolean;
};

export type AuthSession = {
  token: string;
  address: string;
  expiresAt: string;
};

function uid(prefix: string) {
  return `${prefix}_${randomBytes(6).toString("hex")}`;
}

const SEED_VERSION = 2;

export class AgePayStore {
  seedVersion = 0;
  humans = new Map<string, HumanIdentity>();
  agents = new Map<string, AgentRecord>();
  permissions = new Map<string, SpendingPermission>();
  payments = new Map<string, PaymentRecord>();
  receipts = new Map<string, AuditReceipt>();
  events: AuditEvent[] = [];
  /** Idempotency key -> payment id. Prevents a second execution of the same request. */
  idempotency = new Map<string, string>();
  challenges = new Map<string, AuthChallenge>();
  sessions = new Map<string, AuthSession>();
  /** When false, mutations stay in memory. The server store turns this on. */
  durable = false;
  /** Distinguishes this store from older in-memory instances kept by the dev server. */
  storage = "sqlite" as const;

  seedDemo() {
    if (this.seedVersion === SEED_VERSION) return;
    this.humans.clear();
    this.agents.clear();
    this.permissions.clear();
    this.payments.clear();
    this.receipts.clear();
    this.events = [];
    this.idempotency.clear();
    this.challenges.clear();
    this.sessions.clear();

    const now = new Date();
    const week = new Date(now);
    week.setDate(week.getDate() + 7);

    const human: HumanIdentity = {
      id: "human_demo_owner",
      displayName: "Workspace owner",
    };
    this.humans.set(human.id, human);

    const payer: AgentRecord = {
      id: "agent_research",
      name: "Research Assistant",
      description: "Requests research reports and pays only inside the owner's spending permission.",
      ownerHumanId: human.id,
      registryRef: undefined,
      verifiedByConcordium: false,
      verificationSource: "none",
      status: "pending",
      category: "research",
      purpose: "Purchase research from registered providers inside a spending permission.",
      capabilities: ["research", "agent-payments"],
      aliases: ["research", "research assistant"],
      mcpEndpoint: "http://localhost:3847/mcp",
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    const payee: AgentRecord = {
      id: "agent_data",
      name: "Data Intelligence Agent",
      description: "Sells a research data service. On-chain registration is checked separately.",
      verifiedByConcordium: false,
      verificationSource: "none",
      status: "pending",
      category: "data-provider",
      purpose: "Sell a market intelligence report for CCD.",
      capabilities: ["research-data", "market-report"],
      aliases: ["data provider", "data intelligence", "market intelligence"],
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    this.agents.set(payer.id, payer);
    this.agents.set(payee.id, payee);

    const permission: SpendingPermission = {
      id: uid("perm"),
      agentId: payer.id,
      ownerLabel: human.displayName,
      maxPerTransaction: 10,
      maxPerDay: 50,
      spentToday: 0,
      maxPerMonth: 200,
      spentThisMonth: 0,
      currency: "CCD",
      allowedTokens: ["CCD"],
      allowedRecipients: [payee.id],
      allowedCategories: ["research-data"],
      humanApprovalAbove: 5,
      agentToAgentAllowed: true,
      requireRegisteredRecipient: false,
      expiresAt: week.toISOString(),
      revocable: true,
      revoked: false,
      signatureKind: "concordium-id",
      createdAt: now.toISOString(),
    };
    this.permissions.set(permission.id, permission);
    this.seedVersion = SEED_VERSION;
    this.recordEvent({
      type: "workspace.seeded",
      agentId: payer.id,
      ownerRef: human.id,
      detail: { note: "Local agents only. Concordium verification is unset until a badge check passes." },
    });
    this.persist();
  }

  recordEvent(event: Omit<AuditEvent, "id" | "at">) {
    this.events.unshift({
      id: uid("evt"),
      at: new Date().toISOString(),
      ...event,
    });
    if (this.events.length > 500) this.events.length = 500;
  }

  persist() {
    if (!this.durable) return;
    saveWorkspace({
      humans: [...this.humans.values()],
      agents: [...this.agents.values()],
      permissions: [...this.permissions.values()],
      payments: [...this.payments.values()],
      receipts: [...this.receipts.values()],
      events: this.events,
      idempotency: [...this.idempotency.entries()],
      challenges: [...this.challenges.values()],
      sessions: [...this.sessions.values()],
    });
  }

  load(): boolean {
    const snapshot = loadWorkspace();
    if (!snapshot) return false;
    this.humans = new Map(snapshot.humans.map((item) => [item.id, item]));
    this.agents = new Map(snapshot.agents.map((item) => [item.id, item]));
    this.permissions = new Map(snapshot.permissions.map((item) => [item.id, item]));
    this.payments = new Map(snapshot.payments.map((item) => [item.id, item]));
    this.receipts = new Map(snapshot.receipts.map((item) => [item.id, item]));
    this.events = snapshot.events;
    this.idempotency = new Map(snapshot.idempotency);
    this.challenges = new Map(snapshot.challenges.map((item) => [item.id, item]));
    this.sessions = new Map(snapshot.sessions.map((item) => [item.token, item]));
    this.seedVersion = SEED_VERSION;
    return this.agents.size > 0;
  }
}

declare global {
  // eslint-disable-next-line no-var
  var __agePayStore: AgePayStore | undefined;
}

export function getStore(): AgePayStore {
  const existing = globalThis.__agePayStore;
  if (!existing || existing.storage !== "sqlite" || typeof existing.persist !== "function" || !existing.challenges) {
    const store = new AgePayStore();
    store.durable = true;
    if (!store.load()) store.seedDemo();
    globalThis.__agePayStore = store;
    return store;
  }
  return existing;
}