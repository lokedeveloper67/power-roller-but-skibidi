
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { LeaderboardRow } from "@/lib/leaderboard.types";

export type { LeaderboardRow };

function publicFetch(key: string): typeof fetch {
  return (input, init) => {
    const headers = new Headers(init?.headers);
    if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
    headers.set("apikey", key);
    return fetch(input, { ...init, headers });
  };
}

export async function getLeaderboard(): Promise<LeaderboardRow[]> {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Leaderboard is not available right now.");
  const client = createClient<Database>(url, key, {
    global: { fetch: publicFetch(key) },
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client
    .from("profiles")
    .select("id, username, roll_count")
    .gt("roll_count", 0)
    .order("roll_count", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(50);
  if (error) {
    console.error("leaderboard query failed", error);
    throw new Error("Couldn't load the leaderboard.");
  }
  return (data ?? []) as LeaderboardRow[];
}
