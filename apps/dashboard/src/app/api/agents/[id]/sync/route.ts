import { NextResponse } from "next/server";
import { syncAgentRegistry } from "@/lib/agepay-server";
import { rejectOperator } from "@/lib/operator";

export const runtime = "nodejs";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const denied = rejectOperator(req);
  if (denied) return denied;
  const { id } = await context.params;
  try {
    const result = await syncAgentRegistry(id);
    if (!result) return NextResponse.json({ ok: false, error: "Agent not found" }, { status: 404 });
    return NextResponse.json({ ok: true, linked: result.linked, agent: result.agent });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Registry sync failed.";
    return NextResponse.json({ ok: false, error: message }, { status: 502 });
  }
}
