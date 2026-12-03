import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin-session";
import { broadcast, createAnnouncement } from "@/lib/announcement.server";
import { writeGlobalSettings } from "@/lib/global-settings.server";

export const dynamic = "force-dynamic";

/** Broadcast a short announcement to every connected visitor. */
export async function POST(request: Request) {
  if (!(await isAdmin())) return NextResponse.json({ ok: false }, { status: 401 });

  const body = (await request.json().catch(() => ({}))) as {
    text?: unknown;
    owner?: unknown;
    emoji?: unknown;
  };
  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!text) return NextResponse.json({ ok: false, error: "Message is empty." }, { status: 400 });

  const announcement = createAnnouncement({
    text,
    owner: typeof body.owner === "string" ? body.owner : "OWNER",
    emoji: typeof body.emoji === "string" ? body.emoji : "♚",
  });

  // Keep the last message around briefly so visitors who just connected still see it.
  await writeGlobalSettings({ lastAnnouncement: announcement });
  broadcast(announcement);
  return NextResponse.json({ ok: true, announcement });
}
