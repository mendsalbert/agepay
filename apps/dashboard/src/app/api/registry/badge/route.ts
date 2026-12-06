import { NextResponse } from "next/server";
import { checkConcordiumBadge } from "@/lib/agepay-server";

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "id query parameter required" }, { status: 400 });
  }
  try {
    const result = await checkConcordiumBadge(id);
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Badge check failed" },
      { status: 502 },
    );
  }
}
