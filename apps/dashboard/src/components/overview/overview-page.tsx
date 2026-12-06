"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  ConsolePage,
  DataTable,
  DataTableHead,
  DataTableRow,
  DataTableTd,
  DataTableTh,
  EmptyState,
  Metric,
  PageHeader,
  Panel,
  PanelLinkAction,
  StatusBadge,
} from "@/components/console/ui";
import { useLiveWorkspace } from "@/lib/live/use-workspace";
import { formatRelative, shortAddress } from "@/lib/utils";

export function OverviewPage() {
  const { data, error, loading } = useLiveWorkspace();
  if (loading) return <ConsolePage><p className="text-muted">Loading the workspace…</p></ConsolePage>;
  if (!data) return <ConsolePage><p className="text-danger">{error || "Workspace unavailable."}</p></ConsolePage>;

  const spent = data.payments
    .filter((item) => item.status === "settled")
    .reduce((sum, item) => sum + item.intent.amount, 0);
  const pending = data.payments.filter((item) => item.status === "awaiting_approval");
  const verified = data.agents.filter((agent) => agent.verifiedByConcordium).length;
  const account = data.humans.find((human) => human.concordiumAccount)?.concordiumAccount;
  const nameOf = (id: string) => data.agents.find((agent) => agent.id === id)?.name ?? "Agent";

  return (
    <ConsolePage>
      <PageHeader
        eyebrow="Overview"
        title="Overview"
        description="Agents, spending permissions, and Concordium payments for this workspace. A payment is settled only after testnet finalises it."
        actions={
          <Button asChild>
            <Link href="/agents/new">Create agent</Link>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Agents" numeric={data.agents.length} hint={`${verified} verified by Concordium`} />
        <Metric label="CCD spent" numeric={spent} decimals={2} suffix=" CCD" hint="Finalised AgePay payments" />
        <Metric label="Needs approval" numeric={pending.length} hint={pending.length ? "Waiting for you" : "Nothing is waiting"} highlight={pending.length > 0} />
        <Metric label="Account" value={account ? shortAddress(account) : "Not signed in"} hint={data.signer.configured ? "Server signer is configured" : "Browser wallet signs payments"} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,1fr)]">
        <Panel title="Payments" description="Authorisations and Concordium transfers." action={<PanelLinkAction href="/transactions">All transactions</PanelLinkAction>}>
          {data.payments.length === 0 ? (
            <div className="p-5">
              <EmptyState title="No payments yet" body="Instruct an agent from Operate. The policy engine records every decision here." />
            </div>
          ) : (
            <DataTable minWidth="720px">
              <DataTableHead>
                <tr>
                  <DataTableTh>Agent</DataTableTh>
                  <DataTableTh>Amount</DataTableTh>
                  <DataTableTh>Status</DataTableTh>
                  <DataTableTh>When</DataTableTh>
                </tr>
              </DataTableHead>
              <tbody>
                {data.payments.slice(0, 8).map((payment) => (
                  <DataTableRow key={payment.id}>
                    <DataTableTd><Link href={`/transactions/${payment.id}`} className="text-white hover:underline">{nameOf(payment.intent.agentId)}</Link></DataTableTd>
                    <DataTableTd>{payment.intent.amount} {payment.intent.currency}</DataTableTd>
                    <DataTableTd><StatusBadge status={payment.chainStatus === "finalized" ? "finalized" : payment.status} /></DataTableTd>
                    <DataTableTd>{formatRelative(payment.createdAt)}</DataTableTd>
                  </DataTableRow>
                ))}
              </tbody>
            </DataTable>
          )}
        </Panel>
        <Panel title="Activity" description="Policy and registration events." action={<PanelLinkAction href="/activity">Audit trail</PanelLinkAction>}>
          <ul className="divide-y divide-white/[0.06]">
            {data.events.slice(0, 6).map((event) => (
              <li key={event.id} className="px-5 py-3">
                <p className="text-[14px] text-white">{event.type}</p>
                <p className="mt-1 text-[13px] text-muted">{formatRelative(event.at)}</p>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </ConsolePage>
  );
}
