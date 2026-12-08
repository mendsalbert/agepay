import { AccountAddress } from "@concordium/web-sdk";
import { NextResponse } from "next/server";
import { setAgentWallet } from "@/lib/agepay-server";
import { rejectOperator } from "@/lib/operator";

export const runtime = "nodejs";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const denied = rejectOperator(req);
  if (denied) return denied;
  const { id } = await context.params;
  const body = (await req.json().catch(() => ({}))) as { address?: string };
  if (!body.address) return NextResponse.json({ ok: false, error: "address is required" }, { status: 400 });
  try {
    AccountAddress.fromBase58(body.address);
  } catch {
    return NextResponse.json({ ok: false, error: "Not a Concordium account address" }, { status: 400 });
  }
  const agent = await setAgentWallet(id, body.address);
  if (!agent) return NextResponse.json({ ok: false, error: "Agent not found" }, { status: 404 });
  return NextResponse.json({ ok: true, agent });
}
