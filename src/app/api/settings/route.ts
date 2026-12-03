import { NextResponse } from "next/server";
import { readGlobalSettings } from "@/lib/global-settings.server";

export const dynamic = "force-dynamic";

/** Public read of the global admin settings so every client can apply them. */
export async function GET() {
  const settings = await readGlobalSettings();
  return NextResponse.json(
    { ok: true, settings },
    { headers: { "Cache-Control": "no-store" } },
  );
}
