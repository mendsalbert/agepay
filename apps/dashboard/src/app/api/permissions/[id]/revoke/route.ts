import { NextResponse } from "next/server";
import { revokeSpending } from "@/lib/agepay-server";
import { rejectOperator } from "@/lib/operator";

export const runtime = "nodejs";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const denied = rejectOperator(req);
  if (denied) return denied;
  const { id } = await context.params;
  const permission = await revokeSpending(id);
  if (!permission) return NextResponse.json({ ok: false, error: "Permission not found" }, { status: 404 });
  return NextResponse.json({ ok: true, permission });
}
