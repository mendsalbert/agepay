"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Bot,
  Play,
  Receipt,
  RefreshCw,
  Search,
  Shield,
  type LucideIcon,
} from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { cn, formatDate, formatRelative, shortId } from "@/lib/utils";
import { toast } from "sonner";

type Agent = {
  id: string;
  name: string;
  status: string;
  verifiedByConcordium: boolean;
  walletAddress?: string;
  registryRef?: string;
};

type Permission = {
  id: string;
  agentId: string;
  ownerLabel: string;
  maxPerTransaction: number;
  maxPerDay: number;
  spentToday: number;
  currency: string;
  expiresAt: string;
  revoked: boolean;
};

type Payment = {
  id: string;
  status: string;
  adapter: string;
  txHash?: string;
  explorerUrl?: string;
  createdAt: string;
  intent: {
    amount: number;
    currency: string;
    recipientAgentId: string;
    category: string;
  };
};

type Summary = {
  agents: Agent[];
  permissions: Permission[];
  payments: Payment[];
  receipts: { id: string; paymentId: string; signature: string; createdAt: string }[];
};

type QuickAction = {
  title: string;
  body: string;
  icon: LucideIcon;
  href: string;
};

export function DashboardView() {
  const [data, setData] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/overview");
      if (!res.ok) throw new Error("Failed to load");
      setData(await res.json());
    } catch {
      toast.error("Could not load workspace");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const agents = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    if (!q) return data.agents;
    return data.agents.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.id.toLowerCase().includes(q) ||
        (a.walletAddress?.toLowerCase().includes(q) ?? false),
    );
  }, [data, query]);

  const quickActions: QuickAction[] = [
    {
      title: "Hackathon demo",
      body: "Full Concordium x402 flow",
      icon: Play,
      href: "/demo",
    },
    {
      title: "Verify via MCP",
      body: "Lookup agent identity",
      icon: Bot,
      href: "/demo#mcp",
    },
    {
      title: "Permissions",
      body: "Review delegations",
      icon: Shield,
      href: "#permissions",
    },
    {
      title: "Receipts",
      body: "Audit trail export",
      icon: Receipt,
      href: "#transactions",
    },
  ];

  const lastPayment = data?.payments[0];

  return (
    <div className="page-glow-soft min-h-screen pb-24">
      <SiteHeader />

      <main className="mx-auto max-w-6xl px-6 pt-28">
        <header className="flex flex-wrap items-end justify-between gap-6 border-b border-white/[0.07] pb-6">
          <div>
            <h1 className="font-display text-3xl font-semibold tracking-tight text-white">
              Control center
            </h1>
            <p className="mt-1.5 text-sm text-muted">
              {loading
                ? "Loading agents and policies…"
                : `${data?.agents.length ?? 0} agents · ${data?.permissions.length ?? 0} delegations · ${
                    data?.payments.length ?? 0
                  } payments${
                    lastPayment ? ` · last activity ${formatRelative(lastPayment.createdAt)}` : ""
                  }`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" onClick={() => void load()}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
            <Button asChild>
              <Link href="/demo">
                <Play className="h-4 w-4" />
                Run demo payment
              </Link>
            </Button>
          </div>
        </header>

        <section aria-label="Quick actions" className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.title}
                href={action.href}
                className="group flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-3.5 transition-colors hover:border-white/15 hover:bg-white/[0.04]"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/[0.04] text-white/80 ring-1 ring-white/10 transition-colors group-hover:bg-accent/15 group-hover:text-accent group-hover:ring-accent/30">
                  <Icon className="size-[18px]" strokeWidth={1.75} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-white">{action.title}</span>
                  <span className="mt-0.5 block truncate text-xs text-muted">{action.body}</span>
                </span>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-white/25 group-hover:text-white/70" />
              </Link>
            );
          })}
        </section>

        <section className="mt-14">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-display text-lg font-semibold text-white">Registered agents</h2>
            <label className="relative w-full max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search agents"
                className="h-9 w-full rounded-full border border-white/10 bg-white/[0.03] pl-9 pr-3 text-sm text-white outline-none placeholder:text-muted focus:border-accent/40"
              />
            </label>
          </div>

          <AgentGrid agents={agents} loading={loading} />
        </section>

        <section id="permissions" className="mt-14">
          <h2 className="font-display text-lg font-semibold text-white">Spending delegations</h2>
          <div className="mt-4 overflow-hidden rounded-2xl border border-white/[0.07]">
            <table className="w-full text-left text-sm">
              <thead className="bg-white/[0.03] text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-4 py-3">Delegation</th>
                  <th className="px-4 py-3">Limits</th>
                  <th className="px-4 py-3">Spent today</th>
                  <th className="px-4 py-3">Expires</th>
                </tr>
              </thead>
              <tbody>
                {(data?.permissions ?? []).map((p) => (
                  <tr key={p.id} className="border-t border-white/[0.06]">
                    <td className="px-4 py-3">
                      <p className="font-medium text-white">{p.ownerLabel}</p>
                      <p className="text-xs text-muted">{shortId(p.id)} · {shortId(p.agentId)}</p>
                    </td>
                    <td className="px-4 py-3 text-muted">
                      {p.maxPerTransaction} / tx · {p.maxPerDay} {p.currency} / day
                    </td>
                    <td className="px-4 py-3 text-white">
                      {p.spentToday} {p.currency}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-xs",
                          p.revoked
                            ? "bg-red-500/10 text-red-400"
                            : "bg-emerald-500/10 text-emerald-400",
                        )}
                      >
                        {p.revoked ? "Revoked" : formatRelative(p.expiresAt)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section id="transactions" className="mt-14">
          <h2 className="font-display text-lg font-semibold text-white">Transactions & receipts</h2>
          <div className="mt-4 space-y-3">
            {(data?.payments ?? []).length === 0 ? (
              <p className="text-sm text-muted">No payments yet — run the hackathon demo.</p>
            ) : (
              data?.payments.map((pay) => (
                <article
                  key={pay.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4"
                >
                  <div>
                    <p className="font-medium text-white">
                      {pay.intent.amount} {pay.intent.currency} → {shortId(pay.intent.recipientAgentId)}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {pay.intent.category} · {formatDate(pay.createdAt)} · {pay.adapter} · {pay.status}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {pay.explorerUrl ? (
                      <Button asChild size="sm" variant="secondary">
                        <a href={pay.explorerUrl} target="_blank" rel="noreferrer">
                          CCDExplorer
                        </a>
                      </Button>
                    ) : null}
                    <span className="stat-pill">
                      <Receipt className="h-3 w-3" />
                      {shortId(pay.txHash ?? pay.id, 12)}
                    </span>
                  </div>
                </article>
              ))
            )}
          </div>
        </section>
      </main>
    </div>
  );
}

function AgentGrid({ agents, loading }: { agents: Agent[]; loading: boolean }) {
  if (loading) {
    return <p className="mt-4 text-sm text-muted">Loading…</p>;
  }
  if (agents.length === 0) {
    return <p className="mt-4 text-sm text-muted">No agents match your search.</p>;
  }
  return (
    <p className="mt-4 grid gap-4 sm:grid-cols-2">
      {agents.map((agent) => (
        <article key={agent.id} className="bento-card p-5">
          <div className="flex items-start justify-between gap-3">
            <AgentHead agent={agent} />
            {agent.verifiedByConcordium ? (
              <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-accent">
                Verified by Concordium
              </span>
            ) : null}
          </div>
          <p className="mt-3 font-mono text-xs text-muted">{agent.walletAddress ?? "No wallet"}</p>
          {agent.registryRef ? (
            <p className="mt-1 text-xs text-muted">{agent.registryRef}</p>
          ) : null}
        </article>
      ))}
    </p>
  );
}

function AgentHead({ agent }: { agent: Agent }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex size-10 items-center justify-center rounded-xl bg-white/[0.04] text-accent ring-1 ring-white/10">
        <Bot className="size-[18px]" />
      </span>
      <span>
        <h3 className="font-display text-base font-semibold text-white">{agent.name}</h3>
        <p className="text-xs text-muted">
          {agent.status} · {shortId(agent.id)}
        </p>
      </span>
    </div>
  );
}