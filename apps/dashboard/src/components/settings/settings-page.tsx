"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConsolePage, PageHeader, Panel } from "@/components/console/ui";
import { useLiveWorkspace } from "@/lib/live/use-workspace";
import { disconnectWallet, resetWalletPrompts, walletPromptPending } from "@/lib/wallet/concordium";
import { shortAddress } from "@/lib/utils";

export function SettingsPage() {
  const { data, error, loading } = useLiveWorkspace();
  const [busy, setBusy] = useState(false);
  if (loading) return <ConsolePage><p className="text-muted">Loading settings…</p></ConsolePage>;
  if (!data) return <ConsolePage><p className="text-danger">{error}</p></ConsolePage>;
  const account = data.humans.find((human) => human.concordiumAccount)?.concordiumAccount;

  async function clearStuckPrompt() {
    setBusy(true);
    const result = resetWalletPrompts();
    setBusy(false);
    toast.success(result.note);
  }

  async function logout() {
    setBusy(true);
    const result = await disconnectWallet();
    toast.success(result.note);
    window.location.assign("/");
  }

  return (
    <ConsolePage>
      <PageHeader eyebrow="Preferences" title="Settings" description="Wallet session, network, and the limits of this deployment." />
      <Panel
        title="Session"
        description="Challenge-response sign-in. Concordium keeps its own popup; AgePay can only clear the waiting state on this page."
      >
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div className="space-y-1">
            <p className="text-[14px] text-muted">{account ? shortAddress(account) : "No signed-in account in this workspace record."}</p>
            <p className="text-[13px] text-muted">
              {walletPromptPending()
                ? "AgePay is waiting on a Concordium wallet prompt."
                : "No AgePay-side wallet request is waiting."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" disabled={busy} onClick={() => void clearStuckPrompt()}>
              Clear stuck prompt
            </Button>
            <Button type="button" variant="secondary" disabled={busy || !account} onClick={() => void logout()}>
              Disconnect
            </Button>
          </div>
        </div>
      </Panel>
      <Panel title="Network" description="Development uses Concordium testnet. Mainnet is not enabled.">
        <p className="px-5 py-4 text-[14px] text-muted">
          Server signer: {data.signer.configured ? `configured for ${data.signer.address ? shortAddress(data.signer.address) : "an export"}` : "not configured. Payments are signed in the browser wallet."}
          {data.signer.error ? ` ${data.signer.error}` : ""}
        </p>
      </Panel>
      <Panel title="What this deployment does not do">
        <ul className="list-disc space-y-2 px-8 py-4 text-[14px] text-muted">
          <li>It does not treat a typed account address as proof of ownership.</li>
          <li>It does not mark a payment settled until the testnet node finalises a matching transfer.</li>
          <li>It does not show a Verified by Concordium badge unless the official badge check returns badge_valid.</li>
          <li>x402 and sponsored transactions are not integrated.</li>
        </ul>
      </Panel>
    </ConsolePage>
  );
}
