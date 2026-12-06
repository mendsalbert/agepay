import { NextResponse } from "next/server";

export function rejectOperator(req: Request) {
  const expected = process.env.AGEPAY_OPERATOR_TOKEN;
  if (!expected) return null;
  if (req.headers.get("x-agepay-token") !== expected) {
    return NextResponse.json({ ok: false, error: "Missing operator token" }, { status: 401 });
  }
  return null;
}
