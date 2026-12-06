"use client";

import Link from "next/link";
import { ConsolePage, DataTable, DataTableHead, DataTableRow, DataTableTd, DataTableTh, EmptyState, PageHeader, Panel, StatusBadge } from "@/components/console/ui";
import { useLiveWorkspace } from "@/lib/live/use-workspace";
import { formatRelative, shortAddress } from "@/lib/utils";

export function TransactionsPage() {
  const { data, error, loading } = useLiveWorkspace();
  if (loading) return <ConsolePage><p className="text-muted">Loading transactions…</p></ConsolePage>;
  if (!data) return <ConsolePage><p className="text-danger">{error}</p></ConsolePage>;

  return (
    <ConsolePage>
      <PageHeader eyebrow="Financial control" title="Transactions" description="Each row is an AgePay payment. A hash is shown after submission. Settled means the testnet node finalised a matching transfer." />
      {data.payments.length === 0 ? (
        <EmptyState title="No transactions" body="Run an instruction from Operate to create the first payment record." />
      ) : (
        <Panel>
          <DataTable minWidth="860px">
            <DataTableHead>
              <tr>
                <DataTableTh>Payment</DataTableTh>
                <DataTableTh>Amount</DataTableTh>
                <DataTableTh>Status</DataTableTh>
                <DataTableTh>Chain</DataTableTh>
                <DataTableTh>When</DataTableTh>
              </tr>
            </DataTableHead>
            <tbody>
              {data.payments.map((payment) => (
                <DataTableRow key={payment.id}>
                  <DataTableTd>
                    <Link href={`/transactions/${payment.id}`} className="text-white hover:underline">{shortAddress(payment.id)}</Link>
                    <p className="text-[13px] text-muted">{shortAddress(payment.intent.recipientAddress)}</p>
                  </DataTableTd>
                  <DataTableTd>{payment.intent.amount} {payment.intent.currency}</DataTableTd>
                  <DataTableTd><StatusBadge status={payment.status} /></DataTableTd>
                  <DataTableTd><StatusBadge status={payment.chainStatus ?? "not_broadcast"} /></DataTableTd>
                  <DataTableTd>{formatRelative(payment.createdAt)}</DataTableTd>
                </DataTableRow>
              ))}
            </tbody>
          </DataTable>
        </Panel>
      )}
    </ConsolePage>
  );
}
