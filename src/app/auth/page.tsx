"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { getSupabase, isSupabaseConfigured } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { validateUsername } from "@/lib/username";

type Mode = "signin" | "signup" | "forgot";

export default function AuthPage() {
  const router = useRouter();
  const { profile, ready, signOut } = useAuth();
  const [mode, setMode] = useState<Mode>("signin");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Deep link: /auth?mode=signup opens the form ready for a new account.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("mode") === "signup") setMode("signup");
  }, []);

  const switchMode = (m: Mode) => {
    setMode(m);
    setError(null);
    setNotice(null);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const cleanEmail = email.trim();
    if (!cleanEmail) return setError("Enter your email.");
    if (mode !== "forgot" && password.length < 6) return setError("Password needs at least 6 characters.");
    setBusy(true);
    try {
      if (!isSupabaseConfigured()) {
        return setError(
          "Accounts aren't connected yet — this deployment is missing its Supabase URL and publishable key.",
        );
      }
      const supabase = getSupabase();
      if (mode === "signin") {
        const { error: err } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
        if (err)
          return setError(
            err.message.includes("Email not confirmed")
              ? "Confirm your email first — check your inbox."
              : "Wrong email or password.",
          );
        router.push("/");
      } else if (mode === "signup") {
        const nameError = validateUsername(username);
        if (nameError) return setError(nameError);
        const name = username.trim();
        const escaped = name.replace(/[\\%_]/g, "\\$&");
        const { data: taken } = await supabase.from("profiles").select("id").ilike("username", escaped).limit(1);
        if (taken && taken.length > 0) return setError("That username is taken. Try another one.");
        const { data, error: err } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: { emailRedirectTo: window.location.origin, data: { username: name } },
        });
        if (err) {
          const msg = err.message.toLowerCase();
          if (msg.includes("already") || msg.includes("registered"))
            return setError("That email already has an account — sign in instead.");
          return setError(err.message);
        }
        if (data.session && data.user) {
          // The sign-up trigger normally creates this row; this keeps sign-up working
          // on a project where the trigger hasn't been installed yet.
          const { error: profileErr } = await supabase
            .from("profiles")
            .upsert({ id: data.user.id, username: name }, { onConflict: "id", ignoreDuplicates: true });
          if (profileErr) {
            console.error("profile upsert failed", profileErr);
            const dup = profileErr.code === "23505" || /duplicate|unique/i.test(profileErr.message);
            return setError(
              dup
                ? "That username is taken. Try another one."
                : "Account created, but your player profile couldn't be saved. Try signing in.",
            );
          }
          router.push("/");
        } else {
          setNotice("Almost there! Check your email and click the link to confirm your account.");
        }
      } else {
        const { error: err } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (err) return setError(err.message);
        setNotice("If that email has an account, a reset link is on its way.");
      }
    } finally {
      setBusy(false);
    }
  };

  if (ready && profile) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-background px-6 text-center">
        <p className="text-lg text-foreground">
          You&apos;re signed in as <span className="font-semibold">{profile.username}</span>.
        </p>
        <div className="flex w-full max-w-xs flex-col gap-3">
          <Link href="/" className="menu-button">
            Back to menu
          </Link>
          <button type="button" className="menu-button" onClick={() => signOut()}>
            Sign out
          </button>
        </div>
      </main>
    );
  }

  const title = mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Reset password";

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6">
      <Link href="/" className="absolute left-6 top-6 text-sm text-muted-foreground hover:text-foreground">
        ← Menu
      </Link>
      <h1 className="text-3xl font-bold tracking-tight text-foreground">{title}</h1>
      <p className="mt-2 text-center text-sm text-muted-foreground">Your rolls count toward the 🏆 leaderboard.</p>

      <form onSubmit={submit} className="mt-8 flex w-full max-w-xs flex-col gap-3">
        {mode === "signup" && (
          <label className="auth-field">
            <span>Username</span>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              maxLength={20}
              autoComplete="nickname"
              required
            />
            <small className="text-xs text-muted-foreground">3–20 characters · letters, numbers, spaces, - or _</small>
          </label>
        )}
        <label className="auth-field">
          <span>Email</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            maxLength={255}
            autoComplete="email"
            required
          />
        </label>
        {mode !== "forgot" && (
          <label className="auth-field">
            <span>Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              required
            />
          </label>
        )}

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {notice && <p className="text-sm text-foreground">{notice}</p>}

        <button type="submit" disabled={busy} className="menu-button auth-submit">
          {busy ? "…" : mode === "signin" ? "Sign in" : mode === "signup" ? "Sign up" : "Send reset link"}
        </button>
      </form>

      <div className="mt-6 flex flex-col items-center gap-2 text-sm text-muted-foreground">
        {mode === "signin" && (
          <>
            <button type="button" className="hover:text-foreground" onClick={() => switchMode("signup")}>
              No account? <span className="font-semibold text-power">Sign up</span>
            </button>
            <button type="button" className="hover:text-foreground" onClick={() => switchMode("forgot")}>
              Forgot password?
            </button>
          </>
        )}
        {mode !== "signin" && (
          <button type="button" className="hover:text-foreground" onClick={() => switchMode("signin")}>
            Already have an account? <span className="font-semibold text-power">Sign in</span>
          </button>
        )}
      </div>
    </main>
  );
}
