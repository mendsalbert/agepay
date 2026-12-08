import { NextResponse } from "next/server";
import { getOverview } from "@/lib/agepay-server";

export async function GET(req: Request) {
  const paymentId = new URL(req.url).searchParams.get("paymentId");
  const overview = await getOverview();
  const payment = overview.payments.find((item) => item.id === paymentId);
  const payee = overview.agents.find((agent) => agent.id === "agent_data");
  const released =
    payment?.status === "settled" &&
    payment.intent.recipientAgentId === "agent_data" &&
    payment.intent.category === "research-data";

  if (!released) {
    return NextResponse.json(
      {
        protocol: "agepay-resource-gate",
        x402: {
          integrated: false,
          reason:
            "The Concordium exact scheme settles a sender-signed sponsored transaction through a facilitator feePayer (@x402/concordium). AgePay does not invent that settlement.",
          specification:
            "https://github.com/x402-foundation/x402/blob/main/specs/schemes/exact/scheme_exact_concordium.md",
        },
        paymentRequired: {
          asset: "CCD",
          amount: "3",
          payTo: payee?.walletAddress ?? null,
          recipientAgentId: "agent_data",
          how: "Authorise a research-data payment in Operate, broadcast it, and retry with ?paymentId=",
        },
      },
      { status: 402 },
    );
  }

  return NextResponse.json({
    title: "Market intelligence report",
    releasedForPayment: payment.id,
    transaction: payment.txHash ?? null,
    explorerUrl: payment.explorerUrl ?? null,
    body: "Testnet delivery record. The report is released only after AgePay observed a finalised Concordium transfer for this payment.",
  });
}
