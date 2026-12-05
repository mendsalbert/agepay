import { NextResponse } from "next/server";
import { lookupAgentMcp } from "@/lib/agepay-server";

export async function POST(req: Request) {
  const body = (await req.json()) as { agentId?: string };
  if (!body.agentId) {
    return NextResponse.json({ error: "agentId required" }, { status: 400 });
  }
  const result = await lookupAgentMcp(body.agentId);
  if ("error" in result && result.error) {
    return NextResponse.json(result, { status: 404 });
  }
  return NextResponse.json(result);
}