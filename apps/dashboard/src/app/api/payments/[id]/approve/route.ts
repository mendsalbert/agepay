import { NextResponse } from "next/server";
import { decidePayment } from "@/lib/agepay-server";
import { rejectOperator } from "@/lib/operator";

export const runtime = "nodejs";

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const denied = rejectOperator(req);
  if (denied) return denied;
  const { id } = await context.params;
  const body = (await req.json().catch(() => ({}))) as { accept?: boolean };
  const result = await decidePayment(id, body.accept === true);
  return NextResponse.json(result, { status: result.ok ? 200 : 403 });
}
