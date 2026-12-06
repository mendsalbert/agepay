import type { Metadata } from "next";
import { WalletDetailPage } from "@/components/wallets/wallet-detail-page";

export const metadata: Metadata = { title: "Wallet" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <WalletDetailPage id={id} />;
}
