import { NextResponse } from "next/server";
import { publishedCards } from "@/data/published-cards";
import { agentCardDocument, getOverview } from "@/lib/agepay-server";

const CARD_HEADERS = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    const agent = (await getOverview()).agents.find((item) => item.id === id);
    if (agent?.cardJson) return new NextResponse(agent.cardJson, { headers: CARD_HEADERS });
    if (agent) {
      const origin = new URL(req.url).origin;
      return NextResponse.json(agentCardDocument(agent, origin));
    }
  } catch {
    // The hosted filesystem cannot open the local workspace. Serve the anchored card below.
  }
  const published = publishedCards[id];
  if (published) return new NextResponse(published, { headers: CARD_HEADERS });
  return NextResponse.json({ ok: false, error: "Agent not found" }, { status: 404 });
}
