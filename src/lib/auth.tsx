"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { getSupabase, isSupabaseConfigured } from "@/integrations/supabase/client";

export interface Profile {
  username: string;
  roll_count: number;
}

interface AuthState {
  user: User | null;
  profile: Profile | null;
  ready: boolean;
  setRollCount: (count: number) => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export const LEADERBOARD_CHANGED = "superpower:leaderboard-changed";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [ready, setReady] = useState(false);

  const loadProfile = useCallback(async (u: User | null) => {
    if (!u || !isSupabaseConfigured()) {
      setProfile(null);
      return;
    }
    const { data } = await getSupabase()
      .from("profiles")
      .select("username, roll_count")
      .eq("id", u.id)
      .maybeSingle();
    setProfile(data ?? null);
  }, []);

  useEffect(() => {
    // Without credentials the app still runs: players are simply treated as signed out.
    if (!isSupabaseConfigured()) {
      setReady(true);
      return;
    }
    const supabase = getSupabase();
    let active = true;
    void supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      const u = data.session?.user ?? null;
      setUser(u);
      await loadProfile(u);
      setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      const u = session?.user ?? null;
      setUser(u);
      void loadProfile(u);
      window.dispatchEvent(new Event(LEADERBOARD_CHANGED));
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const setRollCount = useCallback((count: number) => {
    setProfile((p) => (p ? { ...p, roll_count: count } : p));
  }, []);

  const signOut = useCallback(async () => {
    if (!isSupabaseConfigured()) return;
    await getSupabase().auth.signOut();
  }, []);

  return (
    <AuthContext.Provider value={{ user, profile, ready, setRollCount, signOut }}>{children}</AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

/** Counts one roll for the signed-in player. Returns the new total, or null if it couldn't be saved. */
export async function recordRoll(): Promise<number | null> {
  if (!isSupabaseConfigured()) return null;
  const { data, error } = await getSupabase().rpc("record_roll");
  if (error) {
    console.error("record_roll failed", error);
    return null;
  }
  return data as number | null;
}
