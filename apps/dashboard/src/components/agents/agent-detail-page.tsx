"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConsolePage, PageHeader, Panel, StatusBadge } from "@/components/console/ui";
import { useLiveWorkspace, type LiveAgent } from "@/lib/live/use-workspace";
import { shortAddress } from "@/lib/utils";

type ContractPayload = {
  contractIndex: number;
  contractSubindex: number;
  receiveName: string;
  energy: number;
  parameterJson: unknown;
  schemaBase64: string;
};

export function AgentDetailPage({ id }: { id: string }) {
  const { data, error, loading, reload } = useLiveWorkspace();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const synced = useRef(false);

  const found = data?.agents.find((item) => item.id === id);
  const needsSync = Boolean(found && found.registryTokenId == null && (found.registrationTxHash || found.status !== "pending"));

  useEffect(() => {
    if (!needsSync || synced.current) return;
    synced.current = true;
    void fetch(`/api/agents/${id}/sync`, { method: "POST" }).then(() => reload());
  }, [id, needsSync, reload]);

  if (loading) return <ConsolePage><p className="text-muted">Loading agent…</p></ConsolePage>;
  if (!data || !found) {
    return <ConsolePage><p className="text-danger">{error || "This agent is not in the workspace."}</p></ConsolePage>;
  }
  const agent: LiveAgent = found;
  const permission = data.permissions.find((item) => item.agentId === agent.id && !item.revoked);
  const account = data.humans.find((human) => human.concordiumAccount)?.concordiumAccount;
  const onChain = agent.registryTokenId != null || Boolean(agent.registrationTxHash);
  const registryStatus = agent.verifiedByConcordium ? "verified" : onChain ? "registered" : "pending";
  const cardIsPublic = Boolean(agent.cardUri && !/\/\/(0\.0\.0\.0|localhost|127\.0\.0\.1)[:/]/.test(agent.cardUri));

  async function signContractUpdate(payload: ContractPayload): Promise<string> {
    if (!account) throw new Error("Sign in with the Concordium wallet before signing.");
    const { detectConcordiumProvider, SchemaType } = await import("@concordium/browser-wallet-api-helpers");
    const { AccountAddress, AccountTransactionType, CcdAmount, ContractAddress, Energy, ReceiveName } = await import("@concordium/web-sdk");
    const provider = await detectConcordiumProvider(5000);
    const submitted = await provider.sendTransaction(
      AccountAddress.fromBase58(account),
      AccountTransactionType.Update,
      {
        amount: CcdAmount.fromMicroCcd(BigInt(0)),
        address: ContractAddress.create(payload.contractIndex, payload.contractSubindex),
        receiveName: ReceiveName.fromString(payload.receiveName),
        maxContractExecutionEnergy: Energy.create(payload.energy),
      },
      payload.parameterJson as never,
      { type: SchemaType.Parameter, value: payload.schemaBase64 },
    );
    return walletHash(submitted);
  }

  async function register() {
    if (!account) {
      setNote("Sign in with the Concordium wallet before registering.");
      return;
    }
    setBusy(true);
    setNote("Building the registry transaction…");
    try {
      const prepared = await fetch(`/api/agents/${agent.id}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sender: account }),
      });
      const payloadJson = await prepared.json();
      if (!prepared.ok) throw new Error(payloadJson.error ?? "Could not build the registry transaction.");
      setNote("Approve the registration in the Concordium wallet.");
      const txHash = await signContractUpdate(payloadJson.payload);
      setNote("Wallet submitted the registration. Waiting for Concordium to finalise it.");
      const confirmed = await fetch(`/api/agents/${agent.id}/registration`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ txHash, sender: account }),
      });
      const result = await confirmed.json();
      const explorer = `https://testnet.ccdscan.io/transactions/${txHash}`;
      if (!confirmed.ok && confirmed.status !== 202) {
        throw new Error(`${result.check?.detail ?? result.error ?? "The registry transaction is not finalised."} ${explorer}`);
      }
      if (confirmed.ok) toast.success("Registry transaction finalised.");
      setNote(`${result.check?.detail ?? "Submitted."} ${explorer}`);
      await fetch(`/api/agents/${agent.id}/sync`, { method: "POST" });
      await reload();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Registration failed.";
      setNote(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  async function publishAndVerify() {
    if (!account) {
      setNote("Sign in with the Concordium wallet before publishing.");
      return;
    }
    setBusy(true);
    setNote("Building the Agent Card at a public URL…");
    try {
      const prepared = await fetch(`/api/agents/${agent.id}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sender: account }),
      });
      const payloadJson = await prepared.json();
      if (!prepared.ok) throw new Error(payloadJson.error ?? "Could not build the card update.");
      setNote(`Approve setAgentURI for token #${payloadJson.payload.tokenId} in the Concordium wallet.`);
      const txHash = await signContractUpdate(payloadJson.payload);
      setNote("Submitted. Waiting for finalisation, then asking Concordium to check the badge…");
      const confirmed = await fetch(`/api/agents/${agent.id}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sender: account, txHash }),
      });
      const result = await confirmed.json();
      const explorer = `https://testnet.ccdscan.io/transactions/${txHash}`;
      if (!confirmed.ok && confirmed.status !== 202) {
        throw new Error(`${result.check?.detail ?? result.error ?? "The update did not finalise."} ${explorer}`);
      }
      if (result.badgeValid) {
        toast.success("Verified by Concordium.");
        setNote(`Concordium reports this badge as valid. ${explorer}`);
      } else {
        setNote(`${result.check?.detail ?? "Submitted."} Badge not valid yet. Try Check badge in a few seconds. ${explorer}`);
      }
      await reload();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Publishing failed.";
      setNote(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  async function checkBadge() {
    setBusy(true);
    try {
      let ref = agent.registryRef;
      if (!ref) {
        const sync = await fetch(`/api/agents/${agent.id}/sync`, { method: "POST" }).then((response) => response.json());
        ref = sync.agent?.registryRef;
      }
      if (!ref) {
        setNote("The indexer has not returned a token for this agent yet.");
        return;
      }
      const response = await fetch(`/api/agents/${agent.id}/badge`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tokenAddress: ref }),
      });
      const json = await response.json();
      setNote(
        json.badgeValid
          ? "Concordium reports this badge as valid."
          : cardIsPublic
            ? "Concordium could not validate the card yet. Publish the card again if the tunnel URL changed."
            : "The on-chain card URL is not public, so Concordium cannot fetch it. Use Publish card & verify.",
      );
      await reload();
    } finally {
      setBusy(false);
    }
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
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Identity">
          <dl className="space-y-3 px-5 py-4 text-[14px]">
            <Row label="Application id" value={agent.id} />
            <Row label="Category" value={agent.category ?? "—"} />
            <Row label="Wallet" value={agent.walletAddress ? shortAddress(agent.walletAddress) : "Not set"} />
            <Row label="Registry token" value={agent.registryTokenId != null ? `#${agent.registryTokenId}` : "None"} />
            <Row label="Token address" value={agent.registryRef ?? "None"} />
            <Row label="Card URL" value={agent.cardUri ? (cardIsPublic ? "Public" : "Local only") : "Not hosted"} />
            <Row label="Card hash" value={agent.cardHash ? `${agent.cardHash.slice(0, 16)}…` : "Not hosted"} />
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
      <Panel
        title="Concordium registration"
        description="Your wallet signs every registry update. AgePay does not hold that key. Concordium must be able to fetch the card URL before the badge is valid."
      >
        <div className="flex flex-wrap gap-3 px-5 py-4">
          {onChain ? (
            !agent.verifiedByConcordium ? (
              <Button type="button" disabled={busy} onClick={() => void publishAndVerify()}>
                {busy ? "Waiting…" : "Publish card & verify"}
              </Button>
            ) : null
          ) : (
            <Button type="button" disabled={busy} onClick={() => void register()}>{busy ? "Waiting…" : "Sign registration"}</Button>
          )}
          <Button type="button" variant="secondary" disabled={busy} onClick={() => void checkBadge()}>Check badge</Button>
          {agent.cardUri ? <a className="self-center text-[14px] text-muted underline" href={agent.cardUri} target="_blank" rel="noreferrer">Agent Card</a> : null}
          {agent.registrationTxHash ? (
            <a className="self-center text-[14px] text-muted underline" href={`https://testnet.ccdscan.io/transactions/${agent.registrationTxHash}`} target="_blank" rel="noreferrer">Explorer</a>
          ) : null}
        </div>
        {note ? <p className="break-all px-5 pb-4 text-[14px] text-muted">{note}</p> : null}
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
  const text = String(value);
  if (/^[0-9a-fA-F]{64}$/.test(text)) return text;
  throw new Error("The wallet did not return a transaction hash.");
}
