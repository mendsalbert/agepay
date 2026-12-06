"use client";

import { useEffect, useState } from "react";
import { ConsolePage, EmptyState, PageHeader, Panel, StatusBadge } from "@/components/console/ui";
import { shortAddress } from "@/lib/utils";

type Indexed = {
  tokenId: number;
  ownerAccount: string;
  agentUri?: string;
  status: string;
  network: string;
};

export function DiscoverPage() {
  const [agents, setAgents] = useState<Indexed[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    void fetch("/api/registry/agents?limit=12")
      .then((response) => response.json())
      .then((json) => {
        if (!json.ok) throw new Error(json.error);
        setAgents(json.agents);
      })
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Indexer unavailable."));
  }, []);

  return (
    <ConsolePage>
      <PageHeader
        eyebrow="Discovery"
        title="Registered agents"
        description="Agents returned by the Concordium Agent Registry indexer on testnet. A listing is not a Verified by Concordium badge."
      />
      {error ? <p className="text-[14px] text-danger">{error}</p> : null}
      {agents.length === 0 && !error ? <EmptyState title="No indexed agents loaded" body="The indexer request is still running, or testnet returned an empty page." /> : null}
      <div className="grid gap-4">
        {agents.map((agent) => (
          <Panel key={`${agent.network}-${agent.tokenId}`} title={`Token ${agent.tokenId}`} description={agent.agentUri ?? "No agent URI"}>
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-[14px]">
              <p className="text-muted">Owner {shortAddress(agent.ownerAccount)}</p>
              <StatusBadge status={agent.status === "Active" ? "active" : agent.status} />
            </div>
          </Panel>
        ))}
      </div>
    </ConsolePage>
  );
}
