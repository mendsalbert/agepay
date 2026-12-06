"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ConsolePage, EmptyState } from "@/components/console/ui";

export function WalletDetailPage({ id }: { id: string }) {
  return (
    <ConsolePage>
      <EmptyState
        title="Account details live on the agent"
        body={`Wallet ${id} is not a separate simulated balance. Open the agent that uses this Concordium account.`}
        action={<Button asChild size="sm"><Link href="/wallets">Back to accounts</Link></Button>}
      />
    </ConsolePage>
  );
}
