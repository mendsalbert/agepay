import { NextResponse } from "next/server";
import { currentSession } from "@/lib/agepay-server";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const session = await currentSession(readCookie(req.headers.get("cookie"), "agepay_session"));
  if (!session) return NextResponse.json({ ok: false });
  return NextResponse.json({ ok: true, address: session.address, expiresAt: session.expiresAt });
}

function readCookie(header: string | null, name: string) {
  if (!header) return undefined;
  const match = header
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : undefined;
}
