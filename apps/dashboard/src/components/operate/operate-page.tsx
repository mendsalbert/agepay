"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { signInWithConcordium } from "@/lib/wallet/sign-in";

type Overview = {
  agents: Array<{
    id: string;
    name: string;
    walletAddress?: string;
    verifiedByConcordium: boolean;
    verificationSource: string;
    registryRef?: string;
    registryTokenId?: number;
    registrationTxHash?: string;
  }>;
  permissions: Array<{
    id: string;
    agentId: string;
    revoked: boolean;
    maxPerTransaction: number;
    maxPerDay: number;
    maxPerMonth?: number;
    humanApprovalAbove?: number | null;
    currency: string;
  }>;
  payments: Array<{
    id: string;
    status: string;
    chainStatus?: string;
    chainDetail?: string;
    txHash?: string;
    explorerUrl?: string;
    policyVerdict?: string;
    error?: string;
    intent: { amount: number; currency: string; recipientAddress: string; purpose?: string; memo?: string };
  }>;
  signer: { configured: boolean; address: string | null; error: string | null };
  humans: Array<{ concordiumAccount?: string }>;
};

type InstructResult = {
  ok: boolean;
  stage?: string;
  decision?: { verdict?: string; reasons: string[] };
  payment?: Overview["payments"][number];
  trace?: Array<{ tool: string; detail: string }>;
  understanding?: { ok: boolean; reason?: string };
  error?: string;
};

export function OperatePage() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [consensus, setConsensus] = useState<string>("");
  const [account, setAccount] = useState<string>("");
  const [balance, setBalance] = useState<string>("");
  const [instruction, setInstruction] = useState(
    "Pay the data provider 3 CCD for the latest market intelligence report.",
  );
  const [recipient, setRecipient] = useState("");
  const [badge, setBadge] = useState("");
  const [result, setResult] = useState<InstructResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [walletStatus, setWalletStatus] = useState("");

  const reload = useCallback(async () => {
    const response = await fetch("/api/overview", { cache: "no-store" });
    const json = (await response.json()) as Overview;
    setOverview(json);
    const data = json.agents.find((agent) => agent.id === "agent_data");
    if (data?.walletAddress) setRecipient((current) => current || data.walletAddress || "");
  }, []);

  const loadBalance = useCallback(async (address: string) => {
    const balanceResponse = await fetch(`/api/chain/account?address=${encodeURIComponent(address)}`);
    const balanceJson = await balanceResponse.json().catch(() => ({}));
    if (balanceJson.ok) setBalance(`${formatMicro(balanceJson.account.microCcd)} CCD`);
  }, []);

  useEffect(() => {
    void reload();
    void fetch("/api/auth/session")
      .then((response) => response.json())
      .then((json) => {
        if (json.ok && json.address) {
          setAccount(json.address);
          void loadBalance(json.address);
        }
      })
      .catch(() => undefined);
    void fetch("/api/chain/status")
      .then((response) => response.json())
      .then((json) => {
        if (json.ok) {
          setConsensus(`Testnet height ${json.consensus.lastFinalizedBlockHeight}`);
        } else {
          setConsensus(json.error ?? "Node unreachable");
        }
      })
      .catch(() => setConsensus("Node unreachable"));
  }, [reload, loadBalance]);

  const payerId = pickPayer(overview);

  async function connectWallet() {
    setError("");
    setBusy(true);
    try {
      const connected = await signInWithConcordium(setWalletStatus);
      setAccount(connected);
      await loadBalance(connected);
      await reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Wallet connection failed");
      setWalletStatus("");
    } finally {
      setBusy(false);
    }
  }

  async function useAccount(agentId: string) {
    if (!account) return;
    setError("");
    const response = await fetch(`/api/agents/${agentId}/wallet`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ address: agentId === "agent_data" ? recipient || account : account }),
    });
    const json = await response.json();
    if (!response.ok) setError(json.error ?? "Could not save the account");
    await reload();
  }

  async function saveRecipient() {
    setError("");
    const response = await fetch("/api/agents/agent_data/wallet", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ address: recipient }),
    });
    const json = await response.json();
    if (!response.ok) setError(json.error ?? "Recipient rejected");
    await reload();
  }

  async function runInstruction() {
    if (!account) {
      setError("Connect the Concordium wallet before running the agent. That account pays the data provider.");
      return;
    }
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const response = await fetch("/api/agents/instruct", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agentId: payerId, instruction }),
      });
      const json = (await response.json()) as InstructResult;
      if (!response.ok || json.error) setError(json.error ?? "The agent could not run.");
      setResult(json);
      await reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Instruction failed");
    } finally {
      setBusy(false);
    }
  }

  async function signPayment() {
    const payment = result?.payment;
    if (!payment || !account) return;
    setBusy(true);
    setError("");
    try {
      const { detectConcordiumProvider } = await import("@concordium/browser-wallet-api-helpers");
      const { AccountAddress, AccountTransactionType, CcdAmount, DataBlob } = await import("@concordium/web-sdk");
      const provider = await detectConcordiumProvider(5000);
      const memo = `agepay:${payment.id}`;
      const bytes = new TextEncoder().encode(memo);
      const hash = await provider.sendTransaction(
        AccountAddress.fromBase58(account),
        AccountTransactionType.TransferWithMemo,
        {
          amount: CcdAmount.fromMicroCcd(ccdMicro(payment.intent.amount)),
          toAddress: AccountAddress.fromBase58(payment.intent.recipientAddress),
          memo: new DataBlob(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)),
        },
      );
      const txHash = walletHash(hash);
      const confirmed = await fetch(`/api/payments/${payment.id}/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ txHash }),
      });
      const json = await confirmed.json();
      if (!confirmed.ok) setError(json.error ?? json.payment?.chainDetail ?? "The transfer could not be confirmed.");
      setResult(json);
      await reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Wallet signing failed");
    } finally {
      setBusy(false);
    }
  }

  async function executeOnServer() {
    const payment = result?.payment;
    if (!payment) return;
    setBusy(true);
    setError("");
    const response = await fetch(`/api/payments/${payment.id}/execute`, { method: "POST" });
    const json = await response.json();
    setResult(json);
    setBusy(false);
    await reload();
  }

  async function approve(accept: boolean) {
    const payment = result?.payment;
    if (!payment) return;
    const response = await fetch(`/api/payments/${payment.id}/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accept }),
    });
    setResult(await response.json());
    await reload();
  }

  async function revoke() {
    const permission = overview?.permissions.find((item) => item.agentId === payerId && !item.revoked);
    if (!permission) return;
    await fetch(`/api/permissions/${permission.id}/revoke`, { method: "POST" });
    await reload();
  }

  async function checkBadge() {
    setBusy(true);
    setError("");
    const response = await fetch("/api/agents/agent_data/badge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tokenAddress: badge }),
    });
    const json = await response.json();
    if (!response.ok || !json.badgeValid) setError(json.error ?? "Concordium did not report a valid badge.");
    setBusy(false);
    await reload();
  }

  const payer = overview?.agents.find((agent) => agent.id === payerId);
  const payee = overview?.agents.find((agent) => agent.id === "agent_data");
  const permission = overview?.permissions.find((item) => item.agentId === payerId && !item.revoked);
  const payment = result?.payment;

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8">
      <header className="space-y-2">
        <p className="text-[13px] font-medium uppercase tracking-[0.14em] text-muted">Live testnet</p>
        <h1 className="text-[2rem] font-semibold tracking-tight">Agent operations</h1>
        <p className="max-w-2xl text-[15px] leading-relaxed text-muted">
          The research agent proposes a payment. The policy engine authorises it. Concordium finalises it.
          A transaction is shown as settled only after the node confirms the amount, parties, and memo.
        </p>
        <p className="text-[13px] text-muted">{consensus || "Contacting the Concordium node…"}</p>
      </header>

      <section className="grid gap-4 rounded-xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-medium">Concordium wallet</h2>
            <p className="mt-1 text-[13px] text-muted">
              {account || overview?.humans[0]?.concordiumAccount || "Not connected"}
              {balance ? ` · ${balance}` : ""}
            </p>
          </div>
          <Button type="button" size="sm" disabled={busy} onClick={() => void connectWallet()}>
            {busy ? "Waiting for the wallet…" : "Connect wallet"}
          </Button>
        </div>
        {walletStatus ? <p className="text-[14px] text-white" aria-live="polite">{walletStatus}</p> : null}
        {error ? <p className="text-[14px] text-danger">{error}</p> : null}
        <p className="text-[13px] leading-relaxed text-muted">
          Connecting a wallet proves control of an account. It is not a Concordium ID identity proof, and it does not
          display a Verified by Concordium badge.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="secondary" disabled={!account} onClick={() => void useAccount(payerId)}>
            Use this account for the research agent
          </Button>
        </div>
        <p className="text-[13px] text-muted">
          Paying agent: {payer?.name ?? payerId}
          {payer?.registryTokenId != null ? ` (token #${payer.registryTokenId})` : ""} · Wallet: {payer?.walletAddress ?? "not set"} · Badge:{" "}
          {payer?.verifiedByConcordium ? "valid" : "not verified"}
        </p>
      </section>

      <section className="grid gap-3 rounded-xl border border-border bg-card p-5">
        <h2 className="text-[15px] font-medium">Data provider</h2>
        <label className="grid gap-1 text-[13px] text-muted">
          Concordium account that should receive CCD
          <input
            value={recipient}
            onChange={(event) => setRecipient(event.target.value)}
            className="h-11 rounded-lg border border-white/10 bg-black/30 px-3 text-[14px] text-white"
            placeholder="Account address"
            spellCheck={false}
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="secondary" onClick={() => void saveRecipient()}>
            Save recipient
          </Button>
        </div>
        <p className="text-[13px] text-muted">
          Saved recipient: {payee?.walletAddress ?? "not set"} · Official badge: {payee?.verifiedByConcordium ? "valid" : "not verified"}
        </p>
        <label className="grid gap-1 text-[13px] text-muted">
          Agent token address for a real badge check
          <input
            value={badge}
            onChange={(event) => setBadge(event.target.value)}
            className="h-11 rounded-lg border border-white/10 bg-black/30 px-3 text-[14px] text-white"
            placeholder="CIS-8004 token address"
            spellCheck={false}
          />
        </label>
        <Button type="button" size="sm" variant="outline" disabled={!badge || busy} onClick={() => void checkBadge()}>
          Check badge with Concordium
        </Button>
      </section>

      <section className="grid gap-3 rounded-xl border border-border bg-card p-5">
        <h2 className="text-[15px] font-medium">Instruction</h2>
        <p className="text-[13px] text-muted">
          {!overview
            ? "Loading the spending permission…"
            : permission
              ? `Limit ${permission.maxPerTransaction} ${permission.currency} per payment, ${permission.maxPerDay} per day${permission.maxPerMonth ? `, ${permission.maxPerMonth} per month` : ""}. Human approval above ${permission.humanApprovalAbove ?? "—"}.`
              : "Spending permission is revoked."}
        </p>
        <textarea
          value={instruction}
          onChange={(event) => setInstruction(event.target.value)}
          rows={3}
          className="rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-[15px] text-white"
        />
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={busy} onClick={() => void runInstruction()}>
            {busy ? "Working" : "Run agent"}
          </Button>
          <Button type="button" variant="danger" size="sm" onClick={() => void revoke()}>
            Revoke spending
          </Button>
        </div>
        {result?.trace ? (
          <ol className="grid gap-1 text-[13px] text-muted">
            {result.trace.map((step) => (
              <li key={`${step.tool}-${step.detail}`}>
                <span className="text-white">{step.tool}</span> — {step.detail}
              </li>
            ))}
          </ol>
        ) : null}
        {result?.decision ? (
          <p className="text-[14px]">
            Policy: <span className="font-medium">{result.decision.verdict}</span>
            {result.decision.reasons[0] ? ` — ${result.decision.reasons[0]}` : ""}
          </p>
        ) : null}
        {payment ? (
          <div className="grid gap-2 text-[14px]">
            <p>
              Payment {payment.id} · {payment.status} · chain {payment.chainStatus ?? "not_broadcast"}
            </p>
            <p className="text-muted">{payment.chainDetail || payment.error}</p>
            {payment.explorerUrl && payment.txHash ? (
              <a className="text-accent underline" href={payment.explorerUrl} target="_blank" rel="noreferrer">
                {payment.txHash}
              </a>
            ) : null}
            <div className="flex flex-wrap gap-2">
              {payment.status === "authorized" ? (
                <Button type="button" size="sm" disabled={busy || !account} onClick={() => void signPayment()}>
                  Sign transfer
                </Button>
              ) : null}
              {payment.status === "authorized" && overview?.signer.configured ? (
                <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => void executeOnServer()}>
                  Broadcast with server signer
                </Button>
              ) : null}
              {payment.status === "awaiting_approval" ? (
                <>
                  <Button type="button" size="sm" onClick={() => void approve(true)}>
                    Approve
                  </Button>
                  <Button type="button" size="sm" variant="danger" onClick={() => void approve(false)}>
                    Reject
                  </Button>
                </>
              ) : null}
            </div>
          </div>
        ) : null}
        {error ? <p className="text-[14px] text-red-300">{error}</p> : null}
      </section>
    </div>
  );
}

function pickPayer(overview: Overview | null): string {
  if (!overview) return "agent_research";
  const active = new Set(overview.permissions.filter((item) => !item.revoked).map((item) => item.agentId));
  const candidates = overview.agents.filter((agent) => active.has(agent.id) && agent.id !== "agent_data");
  const onChain = candidates.find((agent) => agent.verifiedByConcordium)
    ?? candidates.find((agent) => agent.registryTokenId != null || agent.registrationTxHash);
  return (onChain ?? candidates[0])?.id ?? "agent_research";
}

function ccdMicro(amount: number): bigint {
  const [whole, frac = ""] = amount.toString().split(".");
  return BigInt(whole) * BigInt(1000000) + BigInt((frac + "000000").slice(0, 6));
}

function formatMicro(micro: string) {
  const value = BigInt(micro);
  const scale = BigInt(1000000);
  const whole = value / scale;
  const frac = (value % scale).toString().padStart(6, "0").replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : whole.toString();
}

function walletHash(value: unknown): string {
  if (typeof value === "string" && /^[0-9a-fA-F]{64}$/.test(value)) return value;
  if (value && typeof value === "object" && "toString" in value) {
    const text = String(value);
    if (/^[0-9a-fA-F]{64}$/.test(text)) return text;
  }
  throw new Error("The wallet did not return a transaction hash.");
}
