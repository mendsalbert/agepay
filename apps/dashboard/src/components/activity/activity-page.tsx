"use client";

import { ConsolePage, PageHeader, Panel } from "@/components/console/ui";
import { useLiveWorkspace } from "@/lib/live/use-workspace";
import { formatRelative } from "@/lib/utils";

export function ActivityPage() {
  const { data, error, loading } = useLiveWorkspace();
  if (loading) return <ConsolePage><p className="text-muted">Loading the audit trail…</p></ConsolePage>;
  if (!data) return <ConsolePage><p className="text-danger">{error}</p></ConsolePage>;

  return (
    <ConsolePage>
      <PageHeader eyebrow="Transparency" title="Audit trail" description="Authorisation decisions, wallet sign-in, registration, and revocation. This is the application log, not a chain explorer." />
      <Panel>
        <ul className="divide-y divide-white/[0.06]">
          {data.events.length === 0 ? <li className="px-5 py-6 text-muted">No events yet.</li> : null}
          {data.events.map((event) => (
            <li key={event.id} className="px-5 py-4">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <p className="text-[15px] text-white">{event.type}</p>
                <p className="text-[13px] text-muted">{formatRelative(event.at)}</p>
              </div>
              <p className="mt-1 text-[13px] text-muted">{JSON.stringify(event.detail)}</p>
            </li>
          ))}
        </ul>
      </Panel>
    </ConsolePage>
  );
}
