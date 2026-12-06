import { NextResponse } from "next/server";
import { verifyAgentBadge } from "@/lib/agepay-server";
import { rejectOperator } from "@/lib/operator";

export const runtime = "nodejs";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const denied = rejectOperator(req);
  if (denied) return denied;
  const { id } = await context.params;
  const body = (await req.json().catch(() => ({}))) as { tokenAddress?: string };
  if (!body.tokenAddress) {
    return NextResponse.json({ ok: false, error: "tokenAddress is required" }, { status: 400 });
  }
  try {
    const result = await verifyAgentBadge(id, body.tokenAddress);
    if (!result) return NextResponse.json({ ok: false, error: "Agent not found" }, { status: 404 });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Badge check failed" },
      { status: 502 },
    );
  }
}
