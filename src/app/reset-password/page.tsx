"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { getSupabase, isSupabaseConfigured } from "@/integrations/supabase/client";

export default function ResetPassword() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 6) return setError("Password needs at least 6 characters.");
    if (!isSupabaseConfigured()) return setError("Accounts aren't set up on this deployment yet.");
    setBusy(true);
    const { error: err } = await getSupabase().auth.updateUser({ password });
    setBusy(false);
    if (err) return setError("This reset link has expired. Ask for a new one on the sign-in page.");
    router.push("/");
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6">
      <h1 className="text-3xl font-bold tracking-tight text-foreground">New password</h1>
      <form onSubmit={submit} className="mt-8 flex w-full max-w-xs flex-col gap-3">
        <label className="auth-field">
          <span>New password</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            required
          />
        </label>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy} className="menu-button auth-submit">
          {busy ? "…" : "Save password"}
        </button>
      </form>
      <Link href="/auth" className="mt-6 text-sm text-muted-foreground hover:text-foreground">
        Back to sign in
      </Link>
    </main>
  );
}
