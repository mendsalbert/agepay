export type ChainAdapter = "concordium" | "celo" | "filecoin" | "circle" | "simulated";

export type AgentStatus = "pending" | "registered" | "verified" | "suspended";

export type VerificationSource = "none" | "local-demo" | "concordium-badge";

export type AgentRecord = {
  id: string;
  name: string;
  description: string;
  ownerHumanId?: string;
  registryRef?: string;
  /** True only after a Concordium badge check reports the badge valid. */
  verifiedByConcordium: boolean;
  verificationSource: VerificationSource;
  status: AgentStatus;
  walletAddress?: string;
  mcpEndpoint?: string;
  capabilities?: string[];
  category?: string;
  purpose?: string;
  /** Exact Agent Card bytes returned by Concordium `build_agent_card`. Host these bytes unchanged. */
  cardJson?: string;
  cardHash?: string;
  cardUri?: string;
  registrationTxHash?: string;
  registrationContractIndex?: number;
  registrationReceiveName?: string;
  /** CIS-8004 token id reported by the registry indexer for this agent's card URI. */
  registryTokenId?: number;
  /** Names the instruction parser may use to identify this agent. */
  aliases?: string[];
  /** Set only after Concordium `check_badge` returns `badge_valid: true`. */
  registryNetwork?: string;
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
  /** Optional weekly cap. Omitted means no weekly limit. */
  maxPerWeek?: number;
  spentThisWeek?: number;
  /** Optional monthly cap. Omitted means no monthly limit. */
  maxPerMonth?: number;
  spentThisMonth?: number;
  currency: string;
  /** Empty means any token matching `currency` is not further restricted. */
  allowedTokens?: string[];
  allowedRecipients: string[];
  allowedCategories: string[];
  /** Payments strictly above this amount need a human. Null or omitted means never. */
  humanApprovalAbove?: number | null;
  agentToAgentAllowed?: boolean;
  /** When true, the recipient must be a registered Concordium agent. */
  requireRegisteredRecipient?: boolean;
  expiresAt: string;
  revocable: boolean;
  revoked: boolean;
  suspended?: boolean;
  signatureKind: "eip712" | "webauthn" | "concordium-id";
  createdAt: string;
};

export type PaymentIntent = {
  id: string;
  agentId: string;
  permissionId: string;
  recipientAgentId: string;
  recipientAddress: string;
  /** Concordium account that is allowed to broadcast this payment. */
  senderAddress?: string;
  amount: number;
  currency: string;
  category: string;
  memo?: string;
  rail: "x402" | "direct";
  idempotencyKey: string;
};

export const POLICY_VERDICTS = [
  "APPROVED",
  "REQUIRES_HUMAN_APPROVAL",
  "REJECTED",
  "EXPIRED",
  "REVOKED",
] as const;

export type PolicyVerdict = (typeof POLICY_VERDICTS)[number];

export type PolicyDecision = {
  verdict: PolicyVerdict;
  /** True only for APPROVED. The model never sets this. */
  allowed: boolean;
  reasons: string[];
};

export type PaymentStatus =
  | "pending"
  | "rejected"
  | "awaiting_approval"
  | "authorized"
  | "settled"
  | "failed";

export type ChainBroadcastStatus = "not_broadcast" | "submitted" | "finalized" | "failed";

export type PaymentRecord = {
  id: string;
  intent: PaymentIntent;
  status: PaymentStatus;
  adapter: ChainAdapter;
  policyVerdict?: PolicyVerdict;
  chainStatus?: ChainBroadcastStatus;
  chainDetail?: string;
  txHash?: string;
  explorerUrl?: string;
  receiptId?: string;
  error?: string;
  /** Memo that must appear on the Concordium transfer before it can settle. */
  expectedMemo?: string;
  authorisedUntil?: string;
  createdAt: string;
  settledAt?: string;
};

export type AuditEvent = {
  id: string;
  agentId?: string;
  ownerRef?: string;
  type: string;
  at: string;
  detail: Record<string, string | number | boolean | null>;
  permissionId?: string;
  authorisation?: string;
  txHash?: string;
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
  /** Connected Concordium account. This is wallet control, not a verified identity proof. */
  concordiumAccount?: string;
  verifiedAt?: string;
};