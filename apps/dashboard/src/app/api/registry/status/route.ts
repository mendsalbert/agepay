import { NextResponse } from "next/server";
import { getConcordiumRegistryStatus } from "@/lib/agepay-server";

export async function GET() {
  try {
    const status = await getConcordiumRegistryStatus();
    return NextResponse.json({ ok: true, ...status });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Registry status unavailable",
      },
      { status: 502 },
    );
  }
}
