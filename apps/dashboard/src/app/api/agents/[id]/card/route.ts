import { NextResponse } from "next/server";
import { agentCardDocument, getOverview } from "@/lib/agepay-server";

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const agent = getOverview().agents.find((item) => item.id === id);
  if (!agent) return NextResponse.json({ ok: false, error: "Agent not found" }, { status: 404 });
  if (agent.cardJson) {
    return new NextResponse(agent.cardJson, {
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  const origin = new URL(req.url).origin;
  return NextResponse.json(agentCardDocument(agent, origin));
}
