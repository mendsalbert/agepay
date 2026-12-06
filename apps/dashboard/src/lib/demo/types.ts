export type AgentStatus = "active" | "paused" | "pending" | "restricted";
export type PolicyStatus = "active" | "paused" | "revoked";
export type TxStatus = "settled" | "pending" | "rejected" | "failed";
export type ApprovalStatus = "pending" | "approved" | "rejected";
export type RiskLevel = "low" | "medium" | "high";

export type ActivityType =
  | "agent.registered"
  | "agent.paused"
  | "agent.resumed"
  | "wallet.created"
  | "policy.updated"
  | "policy.paused"
  | "policy.revoked"
  | "payment.requested"
  | "payment.approved"
  | "payment.executed"
  | "payment.rejected";

export type Recipient = {
  id: string;
  label: string;
  address: string;
};

export type Workspace = {
  id: string;
  name: string;
  isDemo: boolean;
};

export type Agent = {
  id: string;
  workspaceId: string;
  name: string;
  role: string;
  description: string;
  status: AgentStatus;
  verified: boolean;
  identityRef: string;
  walletId: string;
  createdAt: string;
};

export type Wallet = {
  id: string;
  workspaceId: string;
  label: string;
  address: string;
  network: string;
  balance: number;
  currency: "CCD";
  agentId: string | null;
  kind: "agent" | "treasury";
};

export type FundingEvent = {
  id: string;
  walletId: string;
  label: string;
  amount: number;
  createdAt: string;
};

export type Policy = {
  id: string;
  workspaceId: string;
  agentId: string;
  status: PolicyStatus;
  maxPerTx: number;
  dailyLimit: number;
  spentToday: number;
  approvalAbove: number;
  currency: "CCD";
  allowedRecipients: Recipient[];
  restrictedRecipients: Recipient[];
  expiresAt: string;
};

export type AuditStep = {
  at: string;
  label: string;
  detail: string;
};

export type Transaction = {
  id: string;
  workspaceId: string;
  agentId: string;
  senderLabel: string;
  senderAddress: string;
  recipientLabel: string;
  recipientAddress: string;
  network: string;
  amount: number;
  currency: "CCD";
  status: TxStatus;
  memo: string;
  policyId: string;
  createdAt: string;
  trail: AuditStep[];
  simulated: true;
};

export type Approval = {
  id: string;
  workspaceId: string;
  agentId: string;
  amount: number;
  currency: "CCD";
  recipientLabel: string;
  recipientAddress: string;
  reason: string;
  policyId: string;
  risk: RiskLevel;
  status: ApprovalStatus;
  createdAt: string;
  transactionId: string;
};

export type ActivityEvent = {
  id: string;
  workspaceId: string;
  type: ActivityType;
  agentId?: string;
  title: string;
  detail: string;
  createdAt: string;
};

export type Notice = {
  id: string;
  workspaceId: string;
  title: string;
  body: string;
  href: string;
  read: boolean;
  createdAt: string;
};

export type Profile = {
  name: string;
  email: string;
  role: string;
};

export type NetworkLink = {
  id: string;
  name: string;
  detail: string;
  connected: boolean;
};

export type Preferences = {
  requireStepUp: boolean;
  sessionAlerts: boolean;
  emailApprovals: boolean;
  inAppActivity: boolean;
  policyChanges: boolean;
  apiKeyMasked: string;
  networks: NetworkLink[];
};

export type DemoData = {
  workspaces: Workspace[];
  activeWorkspaceId: string;
  agents: Agent[];
  wallets: Wallet[];
  funding: FundingEvent[];
  policies: Policy[];
  transactions: Transaction[];
  approvals: Approval[];
  events: ActivityEvent[];
  notices: Notice[];
  profile: Profile;
  preferences: Preferences;
};

export type ActionResult = { ok: true } | { ok: false; error: string };

export type PolicyDraft = {
  maxPerTx: number;
  dailyLimit: number;
  approvalAbove: number;
  expiresAt: string;
  allowedRecipients: Recipient[];
  restrictedRecipients: Recipient[];
};

export type CreateAgentInput = {
  workspaceId: string;
  name: string;
  role: string;
  description: string;
  balance: number;
  network: string;
  maxPerTx: number;
  dailyLimit: number;
  approvalAbove: number;
  recipient: Recipient;
  activate: boolean;
};

export type OnboardingInput = {
  workspaceName: string;
  agentName: string;
  role: string;
  description: string;
  balance: number;
  maxPerTx: number;
  dailyLimit: number;
  approvalAbove: number;
  recipient: Recipient;
};
