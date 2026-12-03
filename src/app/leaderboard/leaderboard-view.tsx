"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { LeaderboardRow } from "@/lib/leaderboard.types";
import { useAuth } from "@/lib/auth";

export function LeaderboardView({ rows, error }: { rows: LeaderboardRow[]; error: string | null }) {
  const router = useRouter();
  const { user, profile, ready } = useAuth();
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (retry === 0) return;
    router.refresh();
  }, [retry, router]);

  return (
    <main className="mx-auto min-h-screen max-w-xl bg-background px-6 py-6">
      <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">
        ← Menu
      </Link>
      <h1 className="mt-8 text-center text-3xl font-bold tracking-tight text-foreground">🏆 Leaderboard</h1>
      <p className="mt-2 text-center text-sm text-muted-foreground">Most rolls of the red button, across every mode.</p>

      {ready && (
        <p className="mt-4 text-center text-sm text-muted-foreground">
          {profile ? (
            <>
              You: <span className="font-semibold text-foreground">{profile.username}</span> · {profile.roll_count} rolls
            </>
          ) : (
            <>
              <Link href="/auth" className="font-semibold text-power hover:underline">
                Sign in
              </Link>{" "}
              to get on the leaderboard.
            </>
          )}
        </p>
      )}

      {error ? (
        <div className="mt-12 flex flex-col items-center gap-4">
          <p className="text-muted-foreground">{error}</p>
          <button type="button" className="menu-button" onClick={() => setRetry((r) => r + 1)}>
            Try again
          </button>
        </div>
      ) : rows.length === 0 ? (
        <p className="mt-12 text-center text-muted-foreground">No rolls yet. Be the first!</p>
      ) : (
        <ol className="mt-8 space-y-2 pb-16">
          {rows.map((row, i) => (
            <li key={row.id} className={`leader-row ${user?.id === row.id ? "leader-row-you" : ""}`}>
              <span className="leader-rank">{i < 3 ? ["🥇", "🥈", "🥉"][i] : `#${i + 1}`}</span>
              <span className="flex-1 truncate font-medium text-foreground">{row.username}</span>
              <span className="tabular-nums text-muted-foreground">
                {row.roll_count.toLocaleString()} {row.roll_count === 1 ? "roll" : "rolls"}
              </span>
            </li>
          ))}
        </ol>
      )}
    </main>
  );
}
