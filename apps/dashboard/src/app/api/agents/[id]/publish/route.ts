import { NextResponse } from "next/server";
import { confirmCardPublish, prepareCardPublish, publicOrigin } from "@/lib/agepay-server";
import { rejectOperator } from "@/lib/operator";

export const runtime = "nodejs";

const ACCOUNT = /^[1-9A-HJ-NP-Za-km-z]{48,60}$/;

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const denied = rejectOperator(req);
  if (denied) return denied;
  const { id } = await context.params;
  const body = (await req.json().catch(() => null)) as { sender?: string; txHash?: string } | null;
  if (!body?.sender || !ACCOUNT.test(body.sender)) {
    return NextResponse.json({ ok: false, error: "The owner's Concordium account must sign this update." }, { status: 400 });
  }
  try {
    if (body.txHash) {
      if (!/^[0-9a-fA-F]{64}$/.test(body.txHash)) {
        return NextResponse.json({ ok: false, error: "Invalid transaction hash." }, { status: 400 });
      }
      const result = await confirmCardPublish(id, body.txHash, body.sender);
      if (!result) return NextResponse.json({ ok: false, error: "Agent not found" }, { status: 404 });
      const waiting = result.check.status === "submitted";
      return NextResponse.json(
        { ok: result.check.ok, check: result.check, badgeValid: result.badge?.badgeValid ?? false, agent: result.agent },
        { status: result.check.ok ? 200 : waiting ? 202 : 409 },
      );
    }
    const origin = await publicOrigin(new URL(req.url).origin);
    const payload = await prepareCardPublish(id, origin, body.sender);
    if (!payload) return NextResponse.json({ ok: false, error: "Agent not found" }, { status: 404 });
    return NextResponse.json({ ok: true, payload });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Card publish failed.";
    return NextResponse.json({ ok: false, error: message }, { status: 502 });
  }
}
