import { NextResponse } from "next/server";
import { chainStatus } from "@/lib/agepay-server";

export const runtime = "nodejs";

export async function GET() {
  try {
    return NextResponse.json({ ok: true, consensus: await chainStatus() });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Node unreachable" },
      { status: 502 },
    );
  }
}
