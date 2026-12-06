"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConsolePage, PageHeader, Panel, StatusBadge } from "@/components/console/ui";
import { useLiveWorkspace } from "@/lib/live/use-workspace";
import { shortAddress } from "@/lib/utils";

export function AgentDetailPage({ id }: { id: string }) {
  const { data, error, loading, reload } = useLiveWorkspace();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  if (loading) return <ConsolePage><p className="text-muted">Loading agent…</p></ConsolePage>;
  const found = data?.agents.find((item) => item.id === id);
  if (!data || !found) {
    return <ConsolePage><p className="text-danger">{error || "This agent is not in the workspace."}</p></ConsolePage>;
  }
  const agent = found;
  const permission = data.permissions.find((item) => item.agentId === agent.id && !item.revoked);
  const account = data.humans.find((human) => human.concordiumAccount)?.concordiumAccount;
  const registryStatus = agent.verifiedByConcordium ? "verified" : agent.registrationTxHash ? "registered" : "pending";

  async function register() {
    if (!account) {
      setNote("Sign in with the Concordium wallet on Operate before registering.");
      return;
    }
    setBusy(true);
    setNote("");
    try {
      const prepared = await fetch(`/api/agents/${agent.id}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sender: account }),
      });
      const payloadJson = await prepared.json();
      if (!prepared.ok) throw new Error(payloadJson.error ?? "Could not build the registry transaction.");
      const payload = payloadJson.payload;
      const { detectConcordiumProvider, SchemaType } = await import("@concordium/browser-wallet-api-helpers");
      const { AccountAddress, AccountTransactionType, CcdAmount, ContractAddress, Energy, ReceiveName } = await import("@concordium/web-sdk");
      const provider = await detectConcordiumProvider(5000);
      const submitted = await provider.sendTransaction(
        AccountAddress.fromBase58(account),
        AccountTransactionType.Update,
        {
          amount: CcdAmount.fromMicroCcd(0n),
          address: ContractAddress.create(payload.contractIndex, payload.contractSubindex),
          receiveName: ReceiveName.fromString(payload.receiveName),
          maxContractExecutionEnergy: Energy.create(payload.energy),
        },
        payload.parameterJson,
        { type: SchemaType.Parameter, value: payload.schemaBase64 },
      );
      const txHash = walletHash(submitted);
      setNote("Wallet submitted the registration. Waiting for Concordium to finalise it.");
      const confirmed = await fetch(`/api/agents/${agent.id}/registration`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ txHash, sender: account }),
      });
      const result = await confirmed.json();
      const explorer = `https://testnet.ccdscan.io/transactions/${txHash}`;
      if (confirmed.status === 202) {
        setNote(`${result.check?.detail ?? "Submitted."} ${explorer}`);
        await reload();
        return;
      }
      if (!confirmed.ok) {
        throw new Error(`${result.check?.detail ?? result.error ?? "The registry transaction is not finalised."} ${explorer}`);
      }
      toast.success("Registry transaction finalised.");
      setNote(`${result.check?.detail ?? "Registered."} ${explorer}`);
      await reload();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Registration failed.";
      setNote(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  async function checkBadge() {
    if (!agent.registryRef) {
      setNote("The indexer has not returned a token address yet. Registration can finalise before the badge id is visible.");
      return;
    }
    setBusy(true);
    const response = await fetch(`/api/agents/${agent.id}/badge`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tokenAddress: agent.registryRef }),
    });
    const json = await response.json();
    setBusy(false);
    setNote(json.badgeValid ? "Concordium reports this badge as valid." : "The badge check did not return a valid active badge.");
    await reload();
  }

  return (
    <ConsolePage>
      <PageHeader
        eyebrow="Agent"
        title={agent.name}
        description={agent.description}
        actions={<Button asChild variant="secondary"><Link href="/operate">Open Operate</Link></Button>}
      />
      <div className="flex flex-wrap gap-2">
        <StatusBadge status={registryStatus} />
        <StatusBadge status={agent.verifiedByConcordium ? "verified" : "pending"} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Identity">
          <dl className="space-y-3 px-5 py-4 text-[14px]">
            <Row label="Application id" value={agent.id} />
            <Row label="Category" value={agent.category ?? "—"} />
            <Row label="Wallet" value={agent.walletAddress ? shortAddress(agent.walletAddress) : "Not set"} />
            <Row label="Card hash" value={agent.cardHash ? `${agent.cardHash.slice(0, 16)}…` : "Not hosted"} />
            <Row label="Registry reference" value={agent.registryRef ?? "None"} />
            <Row label="Registration tx" value={agent.registrationTxHash ? shortAddress(agent.registrationTxHash) : "None"} />
          </dl>
        </Panel>
        <Panel title="Spending permission">
          {permission ? (
            <dl className="space-y-3 px-5 py-4 text-[14px]">
              <Row label="Per payment" value={`${permission.maxPerTransaction} ${permission.currency}`} />
              <Row label="Daily" value={`${permission.spentToday} / ${permission.maxPerDay} ${permission.currency}`} />
              <Row label="Monthly" value={`${permission.spentThisMonth ?? 0} / ${permission.maxPerMonth ?? "—"} ${permission.currency}`} />
              <Row label="Approval above" value={permission.humanApprovalAbove == null ? "Never" : `${permission.humanApprovalAbove} ${permission.currency}`} />
              <Row label="Expires" value={new Date(permission.expiresAt).toLocaleString()} />
            </dl>
          ) : (
            <p className="px-5 py-4 text-[14px] text-muted">No active spending permission. Data providers do not spend by default.</p>
          )}
        </Panel>
      </div>
      <Panel title="Concordium registration" description="The wallet signs build_register. AgePay does not hold that key. The card URL must be public before a later badge check can fetch it.">
        <div className="flex flex-wrap gap-3 px-5 py-4">
          <Button type="button" disabled={busy} onClick={() => void register()}>{busy ? "Waiting…" : "Sign registration"}</Button>
          <Button type="button" variant="secondary" disabled={busy} onClick={() => void checkBadge()}>Check badge</Button>
          {agent.cardUri ? <a className="self-center text-[14px] text-muted underline" href={agent.cardUri}>Agent Card</a> : null}
          {agent.registrationTxHash ? (
            <a className="self-center text-[14px] text-muted underline" href={`https://testnet.ccdscan.io/transactions/${agent.registrationTxHash}`}>Explorer</a>
          ) : null}
        </div>
        {note ? <p className="px-5 pb-4 text-[14px] text-muted">{note}</p> : null}
      </Panel>
    </ConsolePage>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right text-white">{value}</dd>
    </div>
  );
}

function walletHash(value: unknown): string {
  if (typeof value === "string" && /^[0-9a-fA-F]{64}$/.test(value)) return value;
  const text = String(value);
  if (/^[0-9a-fA-F]{64}$/.test(text)) return text;
  throw new Error("The wallet did not return a transaction hash.");
}
