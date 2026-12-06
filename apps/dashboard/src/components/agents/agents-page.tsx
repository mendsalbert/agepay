"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  ConsolePage,
  DataTable,
  DataTableHead,
  DataTableRow,
  DataTableTd,
  DataTableTh,
  EmptyState,
  PageHeader,
  Panel,
  SearchField,
  StatusBadge,
} from "@/components/console/ui";
import { useLiveWorkspace } from "@/lib/live/use-workspace";
import { shortAddress } from "@/lib/utils";

export function AgentsPage() {
  const { data, error, loading } = useLiveWorkspace();
  const [query, setQuery] = useState("");
  const rows = useMemo(() => {
    const agents = data?.agents ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return agents;
    return agents.filter((agent) => [agent.name, agent.category, agent.description, agent.status].join(" ").toLowerCase().includes(q));
  }, [data, query]);

  if (loading) return <ConsolePage><p className="text-muted">Loading agents…</p></ConsolePage>;
  if (!data) return <ConsolePage><p className="text-danger">{error}</p></ConsolePage>;

  return (
    <ConsolePage>
      <PageHeader
        eyebrow="Agents"
        title="Agents"
        description="Agents in this workspace. Registered means a finalised Concordium registry transaction. Verified means the official badge check passed."
        actions={<Button asChild><Link href="/agents/new">Create agent</Link></Button>}
      />
      <SearchField value={query} onChange={setQuery} placeholder="Search agents" aria-label="Search agents" />
      {rows.length === 0 ? (
        <EmptyState title="No agents yet" body="Create a research agent or a data provider, then register it from its detail page." action={<Button asChild size="sm"><Link href="/agents/new">Create agent</Link></Button>} />
      ) : (
        <Panel>
          <DataTable minWidth="840px">
            <DataTableHead>
              <tr>
                <DataTableTh>Agent</DataTableTh>
                <DataTableTh>Registry</DataTableTh>
                <DataTableTh>Badge</DataTableTh>
                <DataTableTh>Account</DataTableTh>
              </tr>
            </DataTableHead>
            <tbody>
              {rows.map((agent) => (
                <DataTableRow key={agent.id}>
                  <DataTableTd>
                    <Link href={`/agents/${agent.id}`} className="font-medium text-white hover:underline">{agent.name}</Link>
                    <p className="text-[13px] text-muted">{agent.category ?? "agent"}</p>
                  </DataTableTd>
                  <DataTableTd><StatusBadge status={agent.registrationTxHash ? "registered" : "pending"} /></DataTableTd>
                  <DataTableTd><StatusBadge status={agent.verifiedByConcordium ? "verified" : "pending"} /></DataTableTd>
                  <DataTableTd>{agent.walletAddress ? shortAddress(agent.walletAddress) : "Not set"}</DataTableTd>
                </DataTableRow>
              ))}
            </tbody>
          </DataTable>
        </Panel>
      )}
    </ConsolePage>
  );
}
