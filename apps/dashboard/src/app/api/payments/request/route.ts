import { NextResponse } from "next/server";
import { requestPayment } from "@/lib/agepay-server";
import { rejectOperator } from "@/lib/operator";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const denied = rejectOperator(req);
  if (denied) return denied;
  const body = (await req.json().catch(() => ({}))) as {
    agentId?: string;
    recipient?: string;
    amount?: number | string;
    asset?: string;
    purpose?: string;
    recipientAgentId?: string;
    idempotencyKey?: string;
  };
  const amount = typeof body.amount === "number" ? body.amount : Number(body.amount);
  if (!body.agentId || !body.recipient || !body.purpose || !Number.isFinite(amount)) {
    return NextResponse.json(
      { ok: false, error: "agentId, recipient, amount, and purpose are required" },
      { status: 400 },
    );
  }
  const result = await requestPayment({
    agentId: body.agentId,
    recipient: body.recipient,
    amount,
    asset: body.asset,
    purpose: body.purpose,
    recipientAgentId: body.recipientAgentId,
    idempotencyKey: body.idempotencyKey,
  });
  return NextResponse.json(result, { status: result.ok ? 200 : 403 });
}
