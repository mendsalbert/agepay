import { NextResponse } from "next/server";
import { listIndexedAgents } from "@agepay/core";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const url = new URL(req.url);
  try {
    const agents = await listIndexedAgents({
      network: "testnet",
      limit: Number(url.searchParams.get("limit") ?? 12),
      owner: url.searchParams.get("owner") ?? undefined,
      q: url.searchParams.get("q") ?? undefined,
    });
    return NextResponse.json({ ok: true, agents });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Indexer request failed.";
    return NextResponse.json({ ok: false, error: message, agents: [] }, { status: 502 });
  }
}
