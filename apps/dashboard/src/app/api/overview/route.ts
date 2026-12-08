import { NextResponse } from "next/server";
import { currentSession, getOverview } from "@/lib/agepay-server";

function readCookie(header: string | null, name: string) {
  const parts = header?.split(";").map((part) => part.trim()) ?? [];
  const match = parts.find((part) => part.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : undefined;
}

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const overview = await getOverview();
  const session = await currentSession(readCookie(req.headers.get("cookie"), "agepay_session"));
  if (session) {
    for (const human of overview.humans) {
      if (!human.concordiumAccount) human.concordiumAccount = session.address;
    }
  }
  return NextResponse.json(overview, { headers: { "Cache-Control": "no-store" } });
}