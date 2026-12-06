"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/app/app-shell";
import { ConnectScreen } from "@/components/auth/connect-screen";

export function RequireSession({ children }: { children: React.ReactNode }) {
  const [address, setAddress] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void fetch("/api/auth/session")
      .then((response) => response.json())
      .then((json) => {
        setAddress(typeof json.address === "string" ? json.address : null);
        setReady(true);
      })
      .catch(() => setReady(true));
  }, []);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-[15px] text-muted">
        Checking your session…
      </div>
    );
  }
  if (!address) return <ConnectScreen onConnected={setAddress} />;
  return <AppShell>{children}</AppShell>;
}
