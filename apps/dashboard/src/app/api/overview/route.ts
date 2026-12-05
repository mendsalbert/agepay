import { NextResponse } from "next/server";
import { getOverview } from "@/lib/agepay-server";

export async function GET() {
  return NextResponse.json(getOverview());
}