export type ChainAdapter = "concordium" | "celo" | "filecoin" | "circle" | "simulated";

export type AgentStatus = "pending" | "registered" | "verified" | "suspended";

export type AgentRecord = {
  id: string;
  name: string;
  description: string;
  ownerHumanId?: string;
  registryRef?: string;
  verifiedByConcordium: boolean;
  status: AgentStatus;
  walletAddress?: string;
  mcpEndpoint?: string;
  createdAt: string;
  updatedAt: string;
};

export type SpendingPermission = {
  id: string;
  agentId: string;
  ownerLabel: string;
  maxPerTransaction: number;
  maxPerDay: number;
  spentToday: number;
  currency: string;
  allowedRecipients: string[];
  allowedCategories: string[];
  expiresAt: string;
  revocable: boolean;
  revoked: boolean;
  signatureKind: "eip712" | "webauthn" | "concordium-id";
  createdAt: string;
};

export type PaymentIntent = {
  id: string;
  agentId: string;
  permissionId: string;
  recipientAgentId: string;
  recipientAddress: string;
  amount: number;
  currency: string;
  category: string;
  memo?: string;
  rail: "x402" | "direct";
  idempotencyKey: string;
};

export type PolicyDecision =
  | { allowed: true; reasons: string[] }
  | { allowed: false; reasons: string[] };

export type PaymentStatus = "pending" | "authorized" | "settled" | "failed";

export type PaymentRecord = {
  id: string;
  intent: PaymentIntent;
  status: PaymentStatus;
  adapter: ChainAdapter;
  txHash?: string;
  explorerUrl?: string;
  receiptId?: string;
  error?: string;
  createdAt: string;
  settledAt?: string;
};

export type AuditReceipt = {
  id: string;
  paymentId: string;
  agentId: string;
  humanOwnerId?: string;
  amount: number;
  currency: string;
  recipient: string;
  policySnapshot: {
    permissionId: string;
    maxPerTransaction: number;
    maxPerDay: number;
    spentAfter: number;
  };
  chainEvidence?: {
    adapter: ChainAdapter;
    txHash?: string;
    explorerUrl?: string;
  };
  createdAt: string;
  signature: string;
};

export type HumanIdentity = {
  id: string;
  displayName: string;
  concordiumIdentityRef?: string;
  verifiedAt?: string;
};