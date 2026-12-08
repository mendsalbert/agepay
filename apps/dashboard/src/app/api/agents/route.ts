import { NextResponse } from "next/server";
import { createAgent } from "@/lib/agepay-server";
import { rejectOperator } from "@/lib/operator";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const denied = rejectOperator(req);
  if (denied) return denied;
  const body = (await req.json().catch(() => null)) as {
    name?: string;
    description?: string;
    category?: string;
    purpose?: string;
    capabilities?: string[];
    maxPerTransaction?: number;
    maxPerDay?: number;
    maxPerMonth?: number;
    humanApprovalAbove?: number | null;
    allowedRecipients?: string[];
    allowedCategories?: string[];
  } | null;
  if (!body?.name || !body.description || !body.category) {
    return NextResponse.json({ ok: false, error: "Name, description, and category are required." }, { status: 400 });
  }
  const result = await createAgent({
    name: body.name,
    description: body.description,
    category: body.category,
    purpose: body.purpose ?? body.description,
    capabilities: body.capabilities ?? [],
    maxPerTransaction: body.maxPerTransaction,
    maxPerDay: body.maxPerDay,
    maxPerMonth: body.maxPerMonth,
    humanApprovalAbove: body.humanApprovalAbove,
    allowedRecipients: body.allowedRecipients,
    allowedCategories: body.allowedCategories,
  });
  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
