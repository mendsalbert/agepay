"use client";

import { ConsolePage, PageHeader, Panel, StatusBadge } from "@/components/console/ui";
import { useLiveWorkspace } from "@/lib/live/use-workspace";

export function TransactionDetailPage({ id }: { id: string }) {
  const { data, error, loading } = useLiveWorkspace();
  if (loading) return <ConsolePage><p className="text-muted">Loading transaction…</p></ConsolePage>;
  const payment = data?.payments.find((item) => item.id === id);
  if (!payment) return <ConsolePage><p className="text-danger">{error || "Transaction not found."}</p></ConsolePage>;

  return (
    <ConsolePage>
      <PageHeader eyebrow="Transaction" title={`${payment.intent.amount} ${payment.intent.currency}`} description={payment.chainDetail || payment.error || "Payment record"} />
      <div className="flex gap-2">
        <StatusBadge status={payment.status} />
        <StatusBadge status={payment.policyVerdict ?? payment.status} />
        <StatusBadge status={payment.chainStatus ?? "not_broadcast"} />
      </div>
      <Panel title="Evidence">
        <dl className="space-y-3 px-5 py-4 text-[14px]">
          <Line label="Payment" value={payment.id} />
          <Line label="Recipient" value={payment.intent.recipientAddress} />
          <Line label="Category" value={payment.intent.category} />
          <Line label="Transaction hash" value={payment.txHash ?? "Not submitted"} />
        </dl>
        {payment.explorerUrl ? (
          <p className="px-5 pb-4"><a className="text-[14px] text-white underline" href={payment.explorerUrl}>Open in CCDExplorer</a></p>
        ) : null}
      </Panel>
    </ConsolePage>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd className="mt-1 break-all text-white">{value}</dd>
    </div>
  );
}
