"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowUpRight,
  BadgeCheck,
  CheckCircle2,
  Loader2,
  Network,
  Play,
  Shield,
} from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { cn, shortId } from "@/lib/utils";
import { toast } from "sonner";

type StepState = "idle" | "running" | "done" | "error";

type DemoResult = {
  ok: boolean;
  stage?: string;
  payment?: {
    txHash?: string;
    explorerUrl?: string;
    id: string;
    chainStatus?: string;
    chainDetail?: string;
    status?: string;
  };
  receipt?: { id: string; signature: string };
  decision?: { verdict?: string; allowed: boolean; reasons: string[] };
};

const STEPS = [
  { key: "identity", label: "Load the workspace owner (not a Concordium ID proof)" },
  { key: "registry", label: "Read live Concordium testnet agent registry status" },
  { key: "mcp", label: "Look up the local counterparty record" },
  { key: "policy", label: "Evaluate spending permission" },
  { key: "x402", label: "Authorise payment and broadcast only with a configured Concordium signer" },
  { key: "receipt", label: "Record the policy decision and audit receipt" },
] as const;

export function HackathonDemo() {
  const [amount, setAmount] = useState(3);
  const [registryNote, setRegistryNote] = useState("");
  const [activeStep, setActiveStep] = useState(0);
  const [stepStates, setStepStates] = useState<Record<string, StepState>>({});
  const [mcpPayload, setMcpPayload] = useState<string>("");
  const [result, setResult] = useState<DemoResult | null>(null);
  const [running, setRunning] = useState(false);

  async function runFlow() {
    setRunning(true);
    setResult(null);
    const states: Record<string, StepState> = {};
    STEPS.forEach((s) => {
      states[s.key] = "idle";
    });
    setStepStates(states);
    setActiveStep(0);

    const advance = async (index: number, key: string) => {
      setActiveStep(index);
      setStepStates((prev) => ({ ...prev, [key]: "running" }));
      await new Promise((r) => setTimeout(r, 450));
      setStepStates((prev) => ({ ...prev, [key]: "done" }));
    };

    try {
      await advance(0, "identity");

      setStepStates((prev) => ({ ...prev, registry: "running" }));
      const registryRes = await fetch("/api/registry/status");
      const registryJson = await registryRes.json();
      if (!registryRes.ok || !registryJson.ok) {
        setStepStates((prev) => ({ ...prev, registry: "error" }));
        setRegistryNote(registryJson.error ?? "Registry unreachable");
      } else {
        const agents = registryJson.network?.agents ?? 0;
        const height = registryJson.network?.chainHeight ?? 0;
        setRegistryNote(
          `Testnet indexer: ${agents} registered agents, chain height ${height}. This is a live read, not an AgePay registration.`,
        );
        setStepStates((prev) => ({ ...prev, registry: "done" }));
      }
      setActiveStep(1);

      setStepStates((prev) => ({ ...prev, mcp: "running" }));
      const mcpRes = await fetch("/api/mcp/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agentId: "agent_data" }),
      });
      const mcpJson = await mcpRes.json();
      setMcpPayload(JSON.stringify(mcpJson, null, 2));
      setStepStates((prev) => ({ ...prev, mcp: mcpRes.ok ? "done" : "error" }));
      setActiveStep(2);

      await advance(3, "policy");

      setStepStates((prev) => ({ ...prev, x402: "running" }));
      const payRes = await fetch("/api/demo/pay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount }),
      });
      const payJson = await payRes.json();
      const blocked = !payRes.ok || !payJson.ok;
      setStepStates((prev) => ({
        ...prev,
        policy: payJson.decision ? "done" : "error",
        x402: blocked ? "error" : "done",
      }));
      if (blocked) {
        setResult({ ok: false, stage: payJson.stage, decision: payJson.decision, payment: payJson.payment, receipt: payJson.receipt });
        toast.error(payJson.decision?.verdict ?? "Payment not executed", {
          description: payJson.decision?.reasons?.[0],
        });
        return;
      }
      setActiveStep(4);

      await advance(5, "receipt");
      setResult({
        ok: true,
        stage: payJson.stage,
        payment: payJson.payment,
        receipt: payJson.receipt,
        decision: payJson.decision,
      });
      toast.success(
        payJson.payment?.chainStatus === "finalized" ? "Payment finalised on testnet" : "Payment authorised, not broadcast",
        {
          description: payJson.payment?.chainDetail ?? payJson.decision?.reasons?.[0],
        },
      );
    } catch {
      toast.error("Demo failed");
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="page-glow min-h-screen pb-24">
      <SiteHeader />
      <main className="mx-auto max-w-4xl px-6 pb-16 pt-10">
        <header className="border-b border-white/[0.07] pb-6">
          <p className="text-sm font-medium text-accent">Concordium Trusted Agents</p>
          <h1 className="mt-2 font-display text-3xl font-semibold text-white md:text-4xl">
            Accountable agent payment demo
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
            Research Assistant requests a 3 CCD research report. The policy engine
            approves it. A 15 CCD request is rejected before any transaction exists.
            Concordium registry status is read live. A payment is broadcast only after
            a signer is configured — this screen never invents a transaction hash.
          </p>
        </header>

        <div className="mt-8 flex flex-wrap items-end gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-muted">Payment amount (CCD)</span>
            <input
              type="number"
              min={1}
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
              className="h-10 w-32 rounded-full border border-white/10 bg-black/40 px-4 text-white outline-none focus:border-accent/40"
            />
          </label>
          <Button type="button" size="lg" disabled={running} onClick={() => void runFlow()}>
            {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            Run full flow
          </Button>
          <Button asChild variant="secondary">
            <Link href="/dashboard">
              Dashboard
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>

        <ol className="mt-10 space-y-3">
          {STEPS.map((step, index) => {
            const state = stepStates[step.key] ?? "idle";
            return (
              <li
                key={step.key}
                id={step.key === "mcp" ? "mcp" : undefined}
                className={cn(
                  "flex items-center gap-4 rounded-2xl border px-4 py-3",
                  index === activeStep && running
                    ? "border-accent/40 bg-accent/5"
                    : "border-white/[0.07] bg-white/[0.02]",
                )}
              >
                <StepIcon state={state} index={index} />
                <span className="text-sm text-white">{step.label}</span>
              </li>
            );
          })}
        </ol>

        {mcpPayload ? (
          <section className="mt-8">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-white">
              <Network className="h-4 w-4 text-accent" />
              MCP lookup response
            </h2>
            <pre className="mt-3 overflow-x-auto rounded-2xl border border-white/[0.07] bg-black/50 p-4 text-xs text-muted">
              {mcpPayload}
            </pre>
          </section>
        ) : null}

        {registryNote ? (
          <p className="mt-6 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3 text-sm text-muted">
            {registryNote}
          </p>
        ) : null}

        {result?.decision ? (
          <section className="mt-8 rounded-2xl border border-border bg-card p-6">
            <div className="flex items-center gap-2 text-emerald-400">
              <BadgeCheck className="h-5 w-5" />
              <h2 className="font-display text-lg font-semibold text-white">
                {result.decision.verdict ?? "Decision"}
              </h2>
            </div>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <EvidenceField label="Policy" value={result.decision.reasons[0] ?? ""} />
              <EvidenceField label="Chain" value={result.payment?.chainStatus ?? "not_broadcast"} />
              <EvidenceField label="Payment" value={shortId(result.payment?.id ?? "", 16)} />
              <EvidenceField label="Receipt" value={shortId(result.receipt?.id ?? "", 16)} />
              <EvidenceField label="Tx hash" value={result.payment?.txHash ? shortId(result.payment.txHash, 20) : "none — not broadcast"} />
            </dl>
            {result.payment?.chainDetail ? (
              <p className="mt-4 text-sm text-muted">{result.payment.chainDetail}</p>
            ) : null}
            {result.payment?.explorerUrl ? (
              <Button asChild className="mt-5" variant="secondary">
                <a href={result.payment.explorerUrl} target="_blank" rel="noreferrer">
                  View on CCDExplorer
                  <ArrowUpRight className="h-4 w-4" />
                </a>
              </Button>
            ) : null}
          </section>
        ) : null}

        <section className="mt-10 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5">
          <h2 className="flex items-center gap-2 font-display text-base font-semibold text-white">
            <Shield className="h-4 w-4 text-accent" />
            Security note
          </h2>
          <p className="mt-2 text-sm text-muted">
            The model cannot approve its own payment. Research Assistant may spend at most
            10 CCD per transaction and 50 CCD per day. Amounts above 5 CCD require a human.
            Try 15 CCD to see the limit rejection, or 6 CCD to see a human-approval hold.
            {registryNote ? ` ${registryNote}` : ""}
          </p>
        </section>
      </main>
    </div>
  );
}

function StepIcon({ state, index }: { state: StepState; index: number }) {
  if (state === "running") {
    return <Loader2 className="h-5 w-5 animate-spin text-accent" />;
  }
  if (state === "done") {
    return <CheckCircle2 className="h-5 w-5 text-emerald-400" />;
  }
  return (
    <span className="flex h-5 w-5 items-center justify-center rounded-full border border-white/20 text-[10px] text-muted">
      {index + 1}
    </span>
  );
}

function EvidenceField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted">{label}</dt>
      <dd className="mt-1 font-mono text-white">{value}</dd>
    </div>
  );
}