"use client";

import Link from "next/link";
import { useAuth } from "@/lib/auth";

const MODES = [
  { href: "/random", label: "Random Powers" },
  { href: "/jjk", label: "Jujutsu Kaisen" },
  { href: "/mha", label: "My Hero Academia" },
  { href: "/onepiece", label: "One Piece" },
  { href: "/aot", label: "Attack on Titan" },
  { href: "/demon-slayer", label: "Demon Slayer" },
  { href: "/naruto", label: "Naruto" },
  { href: "/dragonball", label: "Dragon Ball" },
  { href: "/chainsaw-man", label: "Chainsaw Man" },
  { href: "/hunter", label: "Hunter x Hunter" },
  { href: "/bleach", label: "Bleach" },
] as const;

export default function Menu() {
  const { profile, ready, signOut } = useAuth();
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center gap-10 bg-background px-6">
      <div className="absolute right-6 top-6 text-sm text-muted-foreground">
        {ready &&
          (profile ? (
            <span>
              <span className="font-medium text-foreground">{profile.username}</span> · {profile.roll_count} rolls ·{" "}
              <button type="button" className="hover:text-foreground" onClick={() => signOut()}>
                Sign out
              </button>
            </span>
          ) : (
            <span className="flex items-center gap-2">
              <Link href="/auth" className="hover:text-foreground">
                Sign in
              </Link>
              <span aria-hidden="true">·</span>
              <Link href="/auth?mode=signup" className="hover:text-foreground">
                Sign up
              </Link>
            </span>
          ))}
      </div>
      <h1 className="text-3xl font-bold tracking-tight text-foreground">Superpower</h1>
      <nav className="flex w-full max-w-xs flex-col gap-3">
        {MODES.map((m) => (
          <Link key={m.href} href={m.href} className="menu-button">
            {m.label}
          </Link>
        ))}
        <Link href="/book" className="menu-button menu-button-book">
          📖 Book
        </Link>
        <Link href="/gears" className="menu-button menu-button-board">
          ⚙️ Gears
        </Link>
        <Link href="/fuse" className="menu-button menu-button-board">
          🔮 Fuse Machine
        </Link>
        <Link href="/admin" className="menu-button menu-button-board">
          ⚡ Admin Panel
        </Link>
        <Link href="/leaderboard" className="menu-button menu-button-board">
          🏆 Leaderboard
        </Link>
      </nav>
    </main>
  );
}
