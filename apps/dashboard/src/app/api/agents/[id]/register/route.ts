import { NextResponse } from "next/server";
import { prepareAgentRegistration } from "@/lib/agepay-server";
import { rejectOperator } from "@/lib/operator";

export const runtime = "nodejs";

const ACCOUNT = /^[1-9A-HJ-NP-Za-km-z]{48,60}$/;

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const denied = rejectOperator(req);
  if (denied) return denied;
  const { id } = await context.params;
  const body = (await req.json().catch(() => null)) as { sender?: string } | null;
  if (!body?.sender || !ACCOUNT.test(body.sender)) {
    return NextResponse.json({ ok: false, error: "The owner's Concordium account must sign registration." }, { status: 400 });
  }
  const origin = process.env.AGEPAY_PUBLIC_ORIGIN ?? new URL(req.url).origin;
  try {
    const payload = await prepareAgentRegistration(id, origin, body.sender);
    if (!payload) return NextResponse.json({ ok: false, error: "Agent not found" }, { status: 404 });
    if (!payload.schemaBase64) {
      return NextResponse.json({ ok: false, error: "The Agent Registry module schema could not be loaded, so the wallet cannot encode the register parameter." }, { status: 502 });
    }
    return NextResponse.json({ ok: true, payload });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Registration payload failed.";
    return NextResponse.json({ ok: false, error: message }, { status: 502 });
  }
}
