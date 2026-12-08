"use client";

import { useCallback, useEffect, useState } from "react";

export type LiveAgent = {
  id: string;
  name: string;
  description: string;
  status: string;
  category?: string;
  purpose?: string;
  walletAddress?: string;
  verifiedByConcordium: boolean;
  verificationSource: string;
  registryRef?: string;
  registryNetwork?: string;
  cardHash?: string;
  cardUri?: string;
  registrationTxHash?: string;
  registryTokenId?: number;
  capabilities?: string[];
  ownerHumanId?: string;
};

export type LivePermission = {
  id: string;
  agentId: string;
  revoked: boolean;
  suspended?: boolean;
  maxPerTransaction: number;
  maxPerDay: number;
  maxPerMonth?: number;
  spentToday: number;
  spentThisMonth?: number;
  humanApprovalAbove?: number | null;
  currency: string;
  allowedRecipients: string[];
  allowedCategories: string[];
  expiresAt: string;
};

export type LivePayment = {
  id: string;
  status: string;
  chainStatus?: string;
  chainDetail?: string;
  txHash?: string;
  explorerUrl?: string;
  policyVerdict?: string;
  error?: string;
  createdAt: string;
  intent: {
    agentId: string;
    amount: number;
    currency: string;
    recipientAddress: string;
    recipientAgentId: string;
    category: string;
    purpose?: string;
  };
};

export type LiveEvent = {
  id: string;
  type: string;
  at: string;
  agentId?: string;
  detail: Record<string, string | number | boolean | null>;
};

export type LiveWorkspace = {
  agents: LiveAgent[];
  permissions: LivePermission[];
  payments: LivePayment[];
  events: LiveEvent[];
  humans: Array<{ id: string; displayName: string; concordiumAccount?: string }>;
  signer: { configured: boolean; address: string | null; error: string | null };
};

export function useLiveWorkspace() {
  const [data, setData] = useState<LiveWorkspace | null>(null);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    const response = await fetch("/api/overview", { cache: "no-store" });
    if (!response.ok) throw new Error("The workspace could not be loaded.");
    setData((await response.json()) as LiveWorkspace);
    setError("");
  }, []);

  useEffect(() => {
    void reload().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : "The workspace could not be loaded.");
    });
  }, [reload]);

  return { data, error, reload, loading: !data && !error };
}
