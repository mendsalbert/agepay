"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { createDemoData } from "./seed";
import type {
  ActionResult,
  ActivityEvent,
  ActivityType,
  Agent,
  Approval,
  CreateAgentInput,
  DemoData,
  Notice,
  OnboardingInput,
  Policy,
  PolicyDraft,
  Preferences,
  Profile,
  Recipient,
  Transaction,
} from "./types";

type DemoState = DemoData & {
  setWorkspace: (id: string) => void;
  resetDemo: () => void;
  updateProfile: (profile: Profile) => void;
  updatePreferences: (patch: Partial<Preferences>) => void;
  toggleNetwork: (id: string) => void;
  rotateApiKey: () => void;
  markNoticeRead: (id: string) => void;
  markAllNoticesRead: () => void;
  pauseAgent: (id: string) => ActionResult;
  resumeAgent: (id: string) => ActionResult;
  updatePolicy: (id: string, draft: PolicyDraft) => ActionResult;
  pausePolicy: (id: string) => ActionResult;
  resumePolicy: (id: string) => ActionResult;
  revokePolicy: (id: string) => ActionResult;
  approveRequest: (id: string) => ActionResult;
  rejectRequest: (id: string) => ActionResult;
  createAgent: (input: CreateAgentInput) => { ok: true; agentId: string } | { ok: false; error: string };
  completeOnboarding: (input: OnboardingInput) => { ok: true; agentId: string } | { ok: false; error: string };
};

let seq = 0;
function uid(prefix: string) {
  seq += 1;
  return `${prefix}_${Date.now().toString(36)}${seq.toString(36)}`;
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

function nowIso() {
  return new Date().toISOString();
}

function makeEvent(
  workspaceId: string,
  type: ActivityType,
  title: string,
  detail: string,
  agentId?: string,
): ActivityEvent {
  return { id: uid("evt"), workspaceId, type, title, detail, agentId, createdAt: nowIso() };
}

function makeNotice(workspaceId: string, title: string, body: string, href: string): Notice {
  return { id: uid("nt"), workspaceId, title, body, href, read: false, createdAt: nowIso() };
}

function demoAddress(prefix: string) {
  return `3AP${prefix}Demo${Math.random().toString(36).slice(2, 10)}`;
}

export const useDemoStore = create<DemoState>()(
  persist(
    (set, get) => ({
      ...createDemoData(),
      setWorkspace: (id) => {
        if (get().workspaces.some((workspace) => workspace.id === id)) {
          set({ activeWorkspaceId: id });
        }
      },
      resetDemo: () => set({ ...createDemoData() }),
      updateProfile: (profile) => set({ profile }),
      updatePreferences: (patch) =>
        set((state) => ({ preferences: { ...state.preferences, ...patch, networks: patch.networks ?? state.preferences.networks } })),
      toggleNetwork: (id) =>
        set((state) => ({
          preferences: {
            ...state.preferences,
            networks: state.preferences.networks.map((network) =>
              network.id === id ? { ...network, connected: !network.connected } : network,
            ),
          },
        })),
      rotateApiKey: () =>
        set((state) => ({
          preferences: {
            ...state.preferences,
            apiKeyMasked: `agepay_demo_••••${Math.random().toString(16).slice(2, 6)}`,
          },
        })),
      markNoticeRead: (id) =>
        set((state) => ({
          notices: state.notices.map((notice) => (notice.id === id ? { ...notice, read: true } : notice)),
        })),
      markAllNoticesRead: () =>
        set((state) => ({
          notices: state.notices.map((notice) =>
            notice.workspaceId === state.activeWorkspaceId ? { ...notice, read: true } : notice,
          ),
        })),
      pauseAgent: (id) => {
        const agent = get().agents.find((item) => item.id === id);
        if (!agent) return { ok: false, error: "Agent not found." };
        if (agent.status === "paused") return { ok: false, error: "This agent is already paused." };
        set((state) => ({
          agents: state.agents.map((item) => (item.id === id ? { ...item, status: "paused" } : item)),
          events: [
            makeEvent(agent.workspaceId, "agent.paused", "Agent paused", `${agent.name} cannot spend until you resume it.`, agent.id),
            ...state.events,
          ],
          notices: [
            makeNotice(agent.workspaceId, `${agent.name} paused`, "Spending is stopped until you resume this agent.", `/agents/${agent.id}`),
            ...state.notices,
          ],
        }));
        return { ok: true };
      },
      resumeAgent: (id) => {
        const agent = get().agents.find((item) => item.id === id);
        if (!agent) return { ok: false, error: "Agent not found." };
        if (agent.status === "active") return { ok: false, error: "This agent is already active." };
        const wasPending = agent.status === "pending";
        set((state) => ({
          agents: state.agents.map((item) =>
            item.id === id ? { ...item, status: "active" as const, verified: item.verified || wasPending } : item,
          ),
          events: [
            makeEvent(
              agent.workspaceId,
              "agent.resumed",
              agent.status === "pending" ? "Agent activated" : "Agent resumed",
              agent.status === "restricted"
                ? `${agent.name} can spend again inside its policy. Open requests are unchanged.`
                : `${agent.name} is active inside its spending policy.`,
              agent.id,
            ),
            ...state.events,
          ],
        }));
        return { ok: true };
      },
      updatePolicy: (id, draft) => {
        const policy = get().policies.find((item) => item.id === id);
        if (!policy) return { ok: false, error: "Policy not found." };
        if (policy.status === "revoked") return { ok: false, error: "Revoked policies cannot be edited. Create a new one by registering another agent." };
        if (draft.maxPerTx <= 0 || draft.dailyLimit <= 0) {
          return { ok: false, error: "Limits have to be greater than zero." };
        }
        if (draft.maxPerTx > draft.dailyLimit) {
          return { ok: false, error: "The per-transaction maximum cannot be higher than the daily limit." };
        }
        if (draft.approvalAbove < 0 || draft.approvalAbove > draft.maxPerTx) {
          return { ok: false, error: "The approval threshold has to sit between zero and the per-transaction maximum." };
        }
        if (draft.allowedRecipients.length === 0) {
          return { ok: false, error: "Add at least one approved recipient." };
        }
        const agent = get().agents.find((item) => item.id === policy.agentId);
        set((state) => ({
          policies: state.policies.map((item) =>
            item.id === id
              ? {
                  ...item,
                  maxPerTx: round2(draft.maxPerTx),
                  dailyLimit: round2(draft.dailyLimit),
                  approvalAbove: round2(draft.approvalAbove),
                  expiresAt: draft.expiresAt,
                  allowedRecipients: draft.allowedRecipients,
                  restrictedRecipients: draft.restrictedRecipients,
                }
              : item,
          ),
          events: [
            makeEvent(
              policy.workspaceId,
              "policy.updated",
              "Spending policy updated",
              `${agent?.name ?? "Agent"} limits are now ${round2(draft.maxPerTx)} CCD per payment and ${round2(draft.dailyLimit)} CCD per day.`,
              policy.agentId,
            ),
            ...state.events,
          ],
        }));
        return { ok: true };
      },
      pausePolicy: (id) => {
        const policy = get().policies.find((item) => item.id === id);
        if (!policy) return { ok: false, error: "Policy not found." };
        if (policy.status !== "active") return { ok: false, error: "Only an active policy can be paused." };
        const agent = get().agents.find((item) => item.id === policy.agentId);
        set((state) => ({
          policies: state.policies.map((item) => (item.id === id ? { ...item, status: "paused" } : item)),
          events: [
            makeEvent(policy.workspaceId, "policy.paused", "Spending policy paused", `${agent?.name ?? "Agent"} cannot start new payments until the policy is resumed.`, policy.agentId),
            ...state.events,
          ],
        }));
        return { ok: true };
      },
      resumePolicy: (id) => {
        const policy = get().policies.find((item) => item.id === id);
        if (!policy) return { ok: false, error: "Policy not found." };
        if (policy.status !== "paused") return { ok: false, error: "This policy is not paused." };
        const agent = get().agents.find((item) => item.id === policy.agentId);
        set((state) => ({
          policies: state.policies.map((item) => (item.id === id ? { ...item, status: "active" } : item)),
          events: [
            makeEvent(policy.workspaceId, "policy.updated", "Spending policy updated", `${agent?.name ?? "Agent"} policy is active again.`, policy.agentId),
            ...state.events,
          ],
        }));
        return { ok: true };
      },
      revokePolicy: (id) => {
        const policy = get().policies.find((item) => item.id === id);
        if (!policy) return { ok: false, error: "Policy not found." };
        if (policy.status === "revoked") return { ok: false, error: "This policy is already revoked." };
        const agent = get().agents.find((item) => item.id === policy.agentId);
        const at = nowIso();
        set((state) => {
          const pending = state.approvals.filter((item) => item.policyId === id && item.status === "pending");
          const pendingTx = new Set(pending.map((item) => item.transactionId));
          return {
            policies: state.policies.map((item) => (item.id === id ? { ...item, status: "revoked" as const } : item)),
            agents: state.agents.map((item) =>
              item.id === policy.agentId && item.status !== "paused" ? { ...item, status: "restricted" as const } : item,
            ),
            approvals: state.approvals.map((item) =>
              item.policyId === id && item.status === "pending" ? { ...item, status: "rejected" as const } : item,
            ),
            transactions: state.transactions.map((item) =>
              pendingTx.has(item.id)
                ? {
                    ...item,
                    status: "rejected" as const,
                    trail: [...item.trail, { at, label: "Transaction rejected", detail: "The spending policy was revoked before this payment was approved." }],
                  }
                : item,
            ),
            events: [
              makeEvent(policy.workspaceId, "policy.revoked", "Spending policy revoked", `${agent?.name ?? "Agent"} can no longer spend under this policy.`, policy.agentId),
              ...pending.map((item) =>
                makeEvent(policy.workspaceId, "payment.rejected", "Transaction rejected", `${item.amount.toFixed(2)} CCD to ${item.recipientLabel} was rejected because the policy was revoked.`, policy.agentId),
              ),
              ...state.events,
            ],
          };
        });
        return { ok: true };
      },
      approveRequest: (id) => {
        let result: ActionResult = { ok: false, error: "Request not found." };
        set((state) => {
          const approval = state.approvals.find((item) => item.id === id);
          if (!approval || approval.status !== "pending") {
            result = { ok: false, error: "This request is no longer waiting." };
            return state;
          }
          const policy = state.policies.find((item) => item.id === approval.policyId);
          const agent = state.agents.find((item) => item.id === approval.agentId);
          const wallet = state.wallets.find((item) => item.id === agent?.walletId);
          if (!policy || !agent || !wallet) {
            result = { ok: false, error: "The agent, wallet, or policy is missing." };
            return state;
          }
          if (policy.status === "revoked") {
            result = { ok: false, error: "This spending policy has been revoked." };
            return state;
          }
          if (policy.status === "paused") {
            result = { ok: false, error: "Resume the spending policy before approving." };
            return state;
          }
          if (agent.status === "paused") {
            result = { ok: false, error: "Resume the agent before approving a payment." };
            return state;
          }
          if (approval.amount > policy.maxPerTx) {
            result = { ok: false, error: "This amount is above the per-transaction maximum. Raise the policy or reject the request." };
            return state;
          }
          if (policy.spentToday + approval.amount > policy.dailyLimit + 0.001) {
            result = { ok: false, error: "Approving this would pass the daily spending limit." };
            return state;
          }
          if (wallet.balance + 0.001 < approval.amount) {
            result = { ok: false, error: "The wallet balance is too low for this simulated payment." };
            return state;
          }
          const at = nowIso();
          const restricted = policy.restrictedRecipients.some((recipient) => recipient.address === approval.recipientAddress);
          result = { ok: true };
          const trailNote = restricted
            ? "You approved an override. The recipient is on the restricted list. This record is simulated."
            : "You approved the payment. This record is simulated and was not broadcast.";
          return {
            approvals: state.approvals.map((item) => (item.id === id ? { ...item, status: "approved" as const } : item)),
            policies: state.policies.map((item) =>
              item.id === policy.id ? { ...item, spentToday: round2(item.spentToday + approval.amount) } : item,
            ),
            wallets: state.wallets.map((item) =>
              item.id === wallet.id ? { ...item, balance: round2(item.balance - approval.amount) } : item,
            ),
            transactions: state.transactions.map((item) =>
              item.id === approval.transactionId
                ? {
                    ...item,
                    status: "settled" as const,
                    trail: [
                      ...item.trail,
                      { at, label: "Payment approved", detail: trailNote },
                      { at, label: "Payment executed", detail: "Marked settled in the demo ledger." },
                    ],
                  }
                : item,
            ),
            events: [
              makeEvent(approval.workspaceId, "payment.approved", "Payment approved", `${approval.amount.toFixed(2)} CCD from ${agent.name} to ${approval.recipientLabel}.`, agent.id),
              makeEvent(approval.workspaceId, "payment.executed", "Payment executed", `Simulated settlement of ${approval.amount.toFixed(2)} CCD. No network transaction was sent.`, agent.id),
              ...state.events,
            ],
            notices: [
              makeNotice(approval.workspaceId, "Payment approved", `${agent.name} · ${approval.amount.toFixed(2)} CCD to ${approval.recipientLabel}. Simulated.`, `/transactions/${approval.transactionId}`),
              ...state.notices,
            ],
          };
        });
        return result;
      },
      rejectRequest: (id) => {
        let result: ActionResult = { ok: false, error: "Request not found." };
        set((state) => {
          const approval = state.approvals.find((item) => item.id === id);
          if (!approval || approval.status !== "pending") {
            result = { ok: false, error: "This request is no longer waiting." };
            return state;
          }
          const agent = state.agents.find((item) => item.id === approval.agentId);
          const at = nowIso();
          result = { ok: true };
          return {
            approvals: state.approvals.map((item) => (item.id === id ? { ...item, status: "rejected" as const } : item)),
            transactions: state.transactions.map((item) =>
              item.id === approval.transactionId
                ? {
                    ...item,
                    status: "rejected" as const,
                    trail: [...item.trail, { at, label: "Transaction rejected", detail: "You rejected this request. No value moved." }],
                  }
                : item,
            ),
            events: [
              makeEvent(
                approval.workspaceId,
                "payment.rejected",
                "Transaction rejected",
                `${approval.amount.toFixed(2)} CCD from ${agent?.name ?? "Agent"} to ${approval.recipientLabel} was rejected.`,
                approval.agentId,
              ),
              ...state.events,
            ],
          };
        });
        return result;
      },
      createAgent: (input) => {
        const error = validateSpend(input.maxPerTx, input.dailyLimit, input.approvalAbove, input.balance, input.recipient);
        if (error) return { ok: false, error };
        if (!input.name.trim()) return { ok: false, error: "Name the agent." };
        const agentId = uid("ag");
        const walletId = uid("wal");
        const policyId = uid("pol");
        const at = nowIso();
        const address = demoAddress(input.name.replace(/\s+/g, "").slice(0, 12));
        const agent: Agent = {
          id: agentId,
          workspaceId: input.workspaceId,
          name: input.name.trim(),
          role: input.role.trim() || "General",
          description: input.description.trim() || "Custom agent in this demo workspace.",
          status: input.activate ? "active" : "pending",
          verified: input.activate,
          identityRef: `agepay:id:${agentId}`,
          walletId,
          createdAt: at,
        };
        const expires = new Date(Date.now() + 30 * 86_400_000).toISOString();
        set((state) => ({
          agents: [agent, ...state.agents],
          wallets: [
            {
              id: walletId,
              workspaceId: input.workspaceId,
              label: `${agent.name} wallet`,
              address,
              network: input.network,
              balance: round2(input.balance),
              currency: "CCD",
              agentId,
              kind: "agent",
            },
            ...state.wallets,
          ],
          funding: [
            {
              id: uid("fund"),
              walletId,
              label: "Initial simulated funding",
              amount: round2(input.balance),
              createdAt: at,
            },
            ...state.funding,
          ],
          policies: [
            {
              id: policyId,
              workspaceId: input.workspaceId,
              agentId,
              status: "active",
              maxPerTx: round2(input.maxPerTx),
              dailyLimit: round2(input.dailyLimit),
              spentToday: 0,
              approvalAbove: round2(input.approvalAbove),
              currency: "CCD",
              allowedRecipients: [input.recipient],
              restrictedRecipients: [],
              expiresAt: expires,
            },
            ...state.policies,
          ],
          events: [
            makeEvent(input.workspaceId, "agent.registered", "Agent registered", `${agent.name} was added to the workspace.`, agentId),
            makeEvent(input.workspaceId, "wallet.created", "Wallet created", `Simulated wallet ${address} assigned. No keys were generated.`, agentId),
            makeEvent(input.workspaceId, "policy.updated", "Spending policy updated", `Limits set to ${input.maxPerTx} CCD per payment and ${input.dailyLimit} CCD per day.`, agentId),
            ...state.events,
          ],
        }));
        return { ok: true, agentId };
      },
      completeOnboarding: (input) => {
        if (!input.workspaceName.trim()) return { ok: false, error: "Name the workspace." };
        const workspaceId = uid("ws");
        set((state) => ({
          workspaces: [...state.workspaces, { id: workspaceId, name: input.workspaceName.trim(), isDemo: false }],
          activeWorkspaceId: workspaceId,
        }));
        const created = get().createAgent({
          workspaceId,
          name: input.agentName,
          role: input.role,
          description: input.description,
          balance: input.balance,
          network: "Concordium testnet",
          maxPerTx: input.maxPerTx,
          dailyLimit: input.dailyLimit,
          approvalAbove: input.approvalAbove,
          recipient: input.recipient,
          activate: true,
        });
        if (!created.ok) {
          set((state) => ({
            workspaces: state.workspaces.filter((workspace) => workspace.id !== workspaceId),
            activeWorkspaceId: state.workspaces.find((workspace) => workspace.id !== workspaceId)?.id ?? state.activeWorkspaceId,
          }));
          return created;
        }
        return created;
      },
    }),
    {
      name: "agepay-console-demo",
      version: 1,
      partialize: (state) => ({
        workspaces: state.workspaces,
        activeWorkspaceId: state.activeWorkspaceId,
        agents: state.agents,
        wallets: state.wallets,
        funding: state.funding,
        policies: state.policies,
        transactions: state.transactions,
        approvals: state.approvals,
        events: state.events,
        notices: state.notices,
        profile: state.profile,
        preferences: state.preferences,
      }),
    },
  ),
);

function validateSpend(maxPerTx: number, dailyLimit: number, approvalAbove: number, balance: number, recipient: Recipient) {
  if (!recipient.label.trim() || !recipient.address.trim()) return "Add a recipient name and address.";
  if (balance < 0) return "Starting balance cannot be negative.";
  if (maxPerTx <= 0 || dailyLimit <= 0) return "Limits have to be greater than zero.";
  if (maxPerTx > dailyLimit) return "The per-transaction maximum cannot be higher than the daily limit.";
  if (approvalAbove < 0 || approvalAbove > maxPerTx) return "The approval threshold has to sit between zero and the per-transaction maximum.";
  return null;
}

export function useWorkspaceSlice() {
  const workspaceId = useDemoStore((state) => state.activeWorkspaceId);
  const workspaces = useDemoStore((state) => state.workspaces);
  const agents = useDemoStore((state) => state.agents);
  const wallets = useDemoStore((state) => state.wallets);
  const funding = useDemoStore((state) => state.funding);
  const policies = useDemoStore((state) => state.policies);
  const transactions = useDemoStore((state) => state.transactions);
  const approvals = useDemoStore((state) => state.approvals);
  const events = useDemoStore((state) => state.events);
  const notices = useDemoStore((state) => state.notices);

  const workspace = workspaces.find((item) => item.id === workspaceId) ?? workspaces[0];
  const inWorkspace = <T extends { workspaceId: string }>(rows: T[]) => rows.filter((row) => row.workspaceId === workspaceId);

  return {
    workspaceId,
    workspace,
    workspaces,
    agents: inWorkspace(agents),
    wallets: inWorkspace(wallets),
    policies: inWorkspace(policies),
    transactions: inWorkspace(transactions).slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    approvals: inWorkspace(approvals).slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    events: inWorkspace(events).slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    notices: inWorkspace(notices).slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    funding: funding.filter((item) => wallets.some((wallet) => wallet.id === item.walletId && wallet.workspaceId === workspaceId)),
    agentName: (id?: string) => agents.find((agent) => agent.id === id)?.name ?? "Unknown agent",
    policyFor: (agentId: string) => policies.find((policy) => policy.agentId === agentId),
  };
}

export type { Policy, Approval, Transaction };
