import { NextResponse } from "next/server";
import { instructAgent, sessionFrom } from "@/lib/agepay-server";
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
  const session = await sessionFrom(req);
  if (!session) {
    return NextResponse.json({ ok: false, error: "Sign in with the Concordium wallet before running the agent." }, { status: 401 });
  }
  const result = await instructAgent(body.agentId, body.instruction, body.idempotencyKey, session.address);
  return NextResponse.json(result, { status: result.ok ? 200 : 403 });
}
