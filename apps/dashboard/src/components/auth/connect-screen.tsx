"use client";

import { useState } from "react";
import { BrandLockup } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import { isPromptBusyError, resetWalletPrompts } from "@/lib/wallet/concordium";
import { signInWithConcordium } from "@/lib/wallet/sign-in";

export function ConnectScreen({ onConnected }: { onConnected: (address: string) => void }) {
  const [status, setStatus] = useState("The workspace stays closed until your Concordium wallet signs in.");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const promptStuck = Boolean(error && isPromptBusyError(error));

  async function connect() {
    setBusy(true);
    setError("");
    try {
      const address = await signInWithConcordium(setStatus);
      onConnected(address);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Wallet connection failed.";
      setError(message);
      setStatus("Connection did not finish.");
    } finally {
      setBusy(false);
    }
  }

  function clearStuckPrompt() {
    resetWalletPrompts();
    setError("");
    setStatus(
      "AgePay cleared its waiting state. Close every Concordium wallet window and tab, then click Connect wallet. The wallet opens its own prompt.",
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-5 text-white">
      <div className="w-full max-w-md rounded-xl border border-border bg-card px-6 py-8">
        <BrandLockup markSize={28} />
        <h1 className="mt-8 text-[1.75rem] font-semibold tracking-tight">Connect your wallet</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-muted">
          AgePay opens after the Concordium wallet proves control of a testnet account. A signature is required. An address alone is not enough.
        </p>
        <Button type="button" className="mt-8 w-full" disabled={busy} onClick={() => void connect()}>
          {busy ? "Waiting for the wallet…" : "Connect wallet"}
        </Button>
        {promptStuck ? (
          <Button type="button" variant="ghost" className="mt-3 w-full" disabled={busy} onClick={clearStuckPrompt}>
            Clear stuck wallet prompt
          </Button>
        ) : null}
        <p className="mt-4 text-[14px] leading-relaxed text-muted" aria-live="polite">
          {status}
        </p>
        {error ? <p className="mt-3 text-[14px] leading-relaxed text-danger">{error}</p> : null}
      </div>
    </div>
  );
}
