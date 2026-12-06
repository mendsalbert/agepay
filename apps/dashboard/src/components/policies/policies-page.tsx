"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConsolePage, PageHeader, Panel, StatusBadge } from "@/components/console/ui";
import { useLiveWorkspace } from "@/lib/live/use-workspace";

export function PoliciesPage() {
  const { data, error, loading, reload } = useLiveWorkspace();
  const [busy, setBusy] = useState<string | null>(null);
  if (loading) return <ConsolePage><p className="text-muted">Loading permissions…</p></ConsolePage>;
  if (!data) return <ConsolePage><p className="text-danger">{error}</p></ConsolePage>;

  async function revoke(id: string) {
    setBusy(id);
    const response = await fetch(`/api/permissions/${id}/revoke`, { method: "POST" });
    setBusy(null);
    if (!response.ok) {
      toast.error("Revocation failed.");
      return;
    }
    toast.success("Spending permission revoked. Unsubmitted payments are rejected.");
    await reload();
  }

  return (
    <ConsolePage>
      <PageHeader
        eyebrow="Financial control"
        title="Spending permissions"
        description="The policy engine is the authoriser. Revocation rejects new proposals and invalidates authorisations that have not been submitted."
      />
      <div className="space-y-4">
        {data.permissions.length === 0 ? <Panel><p className="px-5 py-6 text-muted">No spending permissions.</p></Panel> : null}
        {data.permissions.map((permission) => {
          const agent = data.agents.find((item) => item.id === permission.agentId);
          return (
            <Panel key={permission.id} title={agent?.name ?? permission.agentId} description={permission.id}>
              <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                <div className="space-y-2 text-[14px] text-muted">
                  <p>Max {permission.maxPerTransaction} {permission.currency} · Daily {permission.spentToday}/{permission.maxPerDay} · Monthly {permission.spentThisMonth ?? 0}/{permission.maxPerMonth ?? "—"}</p>
                  <p>Recipients: {permission.allowedRecipients.join(", ") || "Any"} · Categories: {permission.allowedCategories.join(", ") || "Any"}</p>
                  <p>Expires {new Date(permission.expiresAt).toLocaleString()}</p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={permission.revoked ? "revoked" : "active"} />
                  {permission.revoked ? null : (
                    <Button type="button" variant="danger" size="sm" disabled={busy === permission.id} onClick={() => void revoke(permission.id)}>
                      Revoke
                    </Button>
                  )}
                </div>
              </div>
            </Panel>
          );
        })}
      </div>
    </ConsolePage>
  );
}
