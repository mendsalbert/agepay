"use client";

import Link from "next/link";
import { ConsolePage, EmptyState, PageHeader, Panel } from "@/components/console/ui";
import { useLiveWorkspace } from "@/lib/live/use-workspace";
import { shortAddress } from "@/lib/utils";

export function WalletsPage() {
  const { data, error, loading } = useLiveWorkspace();
  if (loading) return <ConsolePage><p className="text-muted">Loading accounts…</p></ConsolePage>;
  if (!data) return <ConsolePage><p className="text-danger">{error}</p></ConsolePage>;
  const owner = data.humans.find((human) => human.concordiumAccount);

  return (
    <ConsolePage>
      <PageHeader
        eyebrow="Wallets"
        title="Accounts"
        description="Concordium accounts attached to this workspace. AgePay does not display private keys. Balances are read from the testnet node when you connect on Operate."
      />
      <Panel title="Owner" description={owner?.concordiumAccount ?? "Not signed in"}>
        <p className="px-5 py-4 text-[14px] text-muted">
          {owner?.concordiumAccount ? "This account signed an AgePay challenge. That proves control of the account, not a Concordium ID attribute proof." : "Sign in from Operate with the Concordium browser wallet."}
        </p>
      </Panel>
      {data.agents.every((agent) => !agent.walletAddress) ? (
        <EmptyState title="No agent accounts" body="Save a Concordium account on an agent from Operate before it can pay." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.agents.filter((agent) => agent.walletAddress).map((agent) => (
            <Panel key={agent.id} title={agent.name} description={shortAddress(agent.walletAddress ?? "")}>
              <p className="px-5 py-4 text-[14px]"><Link className="text-white underline" href={`/agents/${agent.id}`}>Agent details</Link></p>
            </Panel>
          ))}
        </div>
      )}
    </ConsolePage>
  );
}
