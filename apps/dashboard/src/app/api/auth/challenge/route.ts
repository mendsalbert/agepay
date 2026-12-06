import { NextResponse } from "next/server";
import { beginSignIn } from "@/lib/agepay-server";

export const runtime = "nodejs";

const ACCOUNT = /^[1-9A-HJ-NP-Za-km-z]{48,60}$/;

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { address?: string } | null;
  if (!body?.address || !ACCOUNT.test(body.address)) {
    return NextResponse.json({ ok: false, error: "A Concordium account address is required." }, { status: 400 });
  }
  const challenge = beginSignIn(body.address);
  return NextResponse.json({
    ok: true,
    challengeId: challenge.id,
    message: challenge.message,
    expiresAt: challenge.expiresAt,
  });
}
