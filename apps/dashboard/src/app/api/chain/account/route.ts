import { NextResponse } from "next/server";
import { accountBalance } from "@/lib/agepay-server";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const address = new URL(req.url).searchParams.get("address") ?? "";
  try {
    const account = await accountBalance(address);
    return NextResponse.json({ ok: true, account });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Account lookup failed" },
      { status: 400 },
    );
  }
}
