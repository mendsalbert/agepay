"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConsolePage, EmptyState, PageHeader, Panel } from "@/components/console/ui";
import { useLiveWorkspace } from "@/lib/live/use-workspace";

export function ApprovalsPage() {
  const { data, error, loading, reload } = useLiveWorkspace();
  const [busy, setBusy] = useState<string | null>(null);
  if (loading) return <ConsolePage><p className="text-muted">Loading approvals…</p></ConsolePage>;
  if (!data) return <ConsolePage><p className="text-danger">{error}</p></ConsolePage>;
  const pending = data.payments.filter((item) => item.status === "awaiting_approval");

  async function decide(id: string, accept: boolean) {
    setBusy(id);
    const response = await fetch(`/api/payments/${id}/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accept }),
    });
    const json = await response.json();
    setBusy(null);
    if (!response.ok) toast.error(json.decision?.reasons?.[0] ?? json.error ?? "Decision was not applied.");
    else toast.success(accept ? "Approved. The wallet still has to sign before CCD moves." : "Rejected. No transaction was created.");
    await reload();
  }

  return (
    <ConsolePage>
      <PageHeader eyebrow="Financial control" title="Approvals" description="Payments above the unattended threshold wait here. Approval does not broadcast a transaction." />
      {pending.length === 0 ? (
        <EmptyState title="Nothing is waiting" body="When an agent proposes a payment above its approval threshold, it shows up here." />
      ) : (
        <div className="space-y-4">
          {pending.map((payment) => (
            <Panel key={payment.id} title={`${payment.intent.amount} ${payment.intent.currency}`} description={payment.intent.purpose ?? payment.intent.category}>
              <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                <p className="text-[14px] text-muted">To {payment.intent.recipientAddress}</p>
                <div className="flex gap-2">
                  <Button type="button" size="sm" disabled={busy === payment.id} onClick={() => void decide(payment.id, true)}>Approve</Button>
                  <Button type="button" size="sm" variant="danger" disabled={busy === payment.id} onClick={() => void decide(payment.id, false)}>Reject</Button>
                </div>
              </div>
            </Panel>
          ))}
        </div>
      )}
    </ConsolePage>
  );
}
