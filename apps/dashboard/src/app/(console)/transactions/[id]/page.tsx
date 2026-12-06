import type { Metadata } from "next";
import { TransactionDetailPage } from "@/components/transactions/transaction-detail-page";

export const metadata: Metadata = { title: "Transaction" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TransactionDetailPage id={id} />;
}
