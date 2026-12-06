import { NextResponse } from "next/server";
import { confirmAgentRegistration } from "@/lib/agepay-server";
import { rejectOperator } from "@/lib/operator";

export const runtime = "nodejs";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const denied = rejectOperator(req);
  if (denied) return denied;
  const { id } = await context.params;
  const body = (await req.json().catch(() => null)) as { txHash?: string; sender?: string } | null;
  if (!body?.txHash || !/^[0-9a-fA-F]{64}$/.test(body.txHash) || !body.sender) {
    return NextResponse.json({ ok: false, error: "A transaction hash and sender account are required." }, { status: 400 });
  }
  try {
    const result = await confirmAgentRegistration(id, body.txHash, body.sender);
    if (!result) return NextResponse.json({ ok: false, error: "Agent not found" }, { status: 404 });
    const waiting = result.check.status === "submitted";
    return NextResponse.json(
      { ok: result.check.ok, agent: result.agent, check: result.check },
      { status: result.check.ok ? 200 : waiting ? 202 : 409 },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Registration check failed.";
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
