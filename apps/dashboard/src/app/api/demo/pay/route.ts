import { NextResponse } from "next/server";
import { runHackathonDemo } from "@/lib/agepay-server";

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as { amount?: number; idempotencyKey?: string };
    const amount = typeof body.amount === "number" ? body.amount : 3;
    const result = await runHackathonDemo(amount, body.idempotencyKey);
    const status = result.ok ? 200 : 403;
    return NextResponse.json(result, { status });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Demo failed" },
      { status: 500 },
    );
  }
}