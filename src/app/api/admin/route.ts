import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  ADMIN_COOKIE,
  ADMIN_MAX_AGE,
  isAdmin,
  safeEqual,
  sign,
} from "@/lib/admin-session";
import {
  readGlobalSettings,
  writeGlobalSettings,
  type GlobalSettings,
} from "@/lib/global-settings.server";

export const dynamic = "force-dynamic";

function passcode(): string {
  return process.env.ADMIN_PASSCODE ?? "tungsahur";
}

export { isAdmin };

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ ok: false }, { status: 401 });
  const settings = await readGlobalSettings();
  return NextResponse.json({ ok: true, settings });
}

export async function PUT(request: Request) {
  if (!(await isAdmin())) return NextResponse.json({ ok: false }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as Partial<GlobalSettings>;
  const settings = await writeGlobalSettings(body);
  return NextResponse.json({ ok: true, settings });
}

export async function POST(request: Request) {
  let code = "";
  try {
    const body = (await request.json()) as { code?: unknown };
    code = typeof body.code === "string" ? body.code : "";
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }

  if (!safeEqual(code, passcode())) {
    return NextResponse.json({ ok: false, error: "Incorrect code" }, { status: 401 });
  }

  const value = crypto.randomUUID();
  const jar = await cookies();
  jar.set(ADMIN_COOKIE, `${value}.${sign(value)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ADMIN_MAX_AGE,
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  const jar = await cookies();
  jar.delete(ADMIN_COOKIE);
  return NextResponse.json({ ok: true });
}
