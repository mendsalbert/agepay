import { NextResponse } from "next/server";
import { confirmPayment, sessionFrom } from "@/lib/agepay-server";
import { rejectOperator } from "@/lib/operator";

export const runtime = "nodejs";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const denied = rejectOperator(req);
  if (denied) return denied;
  const { id } = await context.params;
  const body = (await req.json().catch(() => ({}))) as { txHash?: string };
  if (!body.txHash || !/^[0-9a-fA-F]{64}$/.test(body.txHash)) {
    return NextResponse.json({ ok: false, error: "A 64-character transaction hash is required" }, { status: 400 });
  }
  const session = await sessionFrom(req);
  if (!session) {
    return NextResponse.json({ ok: false, error: "Sign in with the Concordium wallet before confirming a transfer." }, { status: 401 });
  }
  try {
    const result = await confirmPayment(id, body.txHash, session.address);
    return NextResponse.json(result, { status: result.ok ? 200 : 409 });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Confirmation failed" },
      { status: 502 },
    );
  }
}
