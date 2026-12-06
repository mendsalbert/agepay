import { NextResponse } from "next/server";
import { instructAgent } from "@/lib/agepay-server";
import { rejectOperator } from "@/lib/operator";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const denied = rejectOperator(req);
  if (denied) return denied;
  const body = (await req.json().catch(() => ({}))) as {
    agentId?: string;
    instruction?: string;
    idempotencyKey?: string;
  };
  if (!body.agentId || !body.instruction) {
    return NextResponse.json({ ok: false, error: "agentId and instruction are required" }, { status: 400 });
  }
  const result = instructAgent(body.agentId, body.instruction, body.idempotencyKey);
  return NextResponse.json(result, { status: result.ok ? 200 : 403 });
}
