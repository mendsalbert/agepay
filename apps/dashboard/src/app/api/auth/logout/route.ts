import { NextResponse } from "next/server";
import { endSession } from "@/lib/agepay-server";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const token = readCookie(req.headers.get("cookie"), "agepay_session");
  await endSession(token);
  const response = NextResponse.json({ ok: true });
  response.cookies.set("agepay_session", "", { httpOnly: true, path: "/", maxAge: 0 });
  return response;
}

function readCookie(header: string | null, name: string) {
  if (!header) return undefined;
  const parts = header.split(";").map((part) => part.trim());
  const match = parts.find((part) => part.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : undefined;
}
