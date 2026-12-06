import { NextResponse } from "next/server";
import { finishSignIn } from "@/lib/agepay-server";
import type { AccountTransactionSignature } from "@agepay/core";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as {
    challengeId?: string;
    address?: string;
    signature?: AccountTransactionSignature;
  } | null;
  if (!body?.challengeId || !body.address || !body.signature) {
    return NextResponse.json({ ok: false, error: "Challenge, account, and signature are required." }, { status: 400 });
  }
  try {
    const result = await finishSignIn(body.challengeId, body.address, body.signature);
    if (!result.ok) return NextResponse.json(result, { status: 401 });
    const response = NextResponse.json({ ok: true, address: result.session.address, expiresAt: result.session.expiresAt });
    response.cookies.set("agepay_session", result.session.token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
      secure: process.env.NODE_ENV === "production",
    });
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Signature verification failed.";
    return NextResponse.json({ ok: false, error: message }, { status: 401 });
  }
}
