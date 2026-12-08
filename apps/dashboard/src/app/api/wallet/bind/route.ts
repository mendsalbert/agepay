import { AccountAddress } from "@concordium/web-sdk";
import { NextResponse } from "next/server";
import { bindOwnerAccount } from "@/lib/agepay-server";
import { rejectOperator } from "@/lib/operator";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const denied = rejectOperator(req);
  if (denied) return denied;
  const body = (await req.json().catch(() => ({}))) as { address?: string };
  if (!body.address) return NextResponse.json({ ok: false, error: "address is required" }, { status: 400 });
  try {
    AccountAddress.fromBase58(body.address);
  } catch {
    return NextResponse.json({ ok: false, error: "Not a Concordium account address" }, { status: 400 });
  }
  const human = await bindOwnerAccount(body.address);
  if (!human) return NextResponse.json({ ok: false, error: "No owner record" }, { status: 404 });
  return NextResponse.json({
    ok: true,
    human,
    note: "A connected account proves wallet control. It is not a Concordium ID identity proof.",
  });
}
