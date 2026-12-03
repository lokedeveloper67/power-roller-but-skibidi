"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  clearPersonalSettings,
  DEFAULT_SETTINGS,
  EVENT_LIST,
  FORCE_LIST,
  getPersonalSettings,
  LUCK_LIST,
  mergeSettings,
  setPersonalSettings,
  SPEED_LIST,
  WEATHER_LIST,
  type AdminScope,
  type AdminSettings,
} from "@/lib/admin-settings";
import { refreshGlobalSettings } from "@/lib/use-admin-settings";

const WEATHER_ICON: Record<string, string> = {
  Clear: "☀️",
  Rain: "🌧️",
  Snow: "❄️",
  Storm: "⛈️",
  Fog: "🌫️",
  Cosmic: "🌌",
  Neon: "🌃",
  Sunset: "🌇",
  Aurora: "🌌",
  Lava: "🌋",
  Underwater: "🌊",
  Sakura: "🌸",
  Matrix: "💚",
  Synthwave: "🌅",
  "Blood Moon": "🌑",
  VHS: "📼",
};

export default function Admin() {
  const [unlocked, setUnlocked] = useState(false);
  const [checking, setChecking] = useState(true);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [scope, setScope] = useState<AdminScope>("global");
  const [global, setGlobal] = useState<AdminSettings>(DEFAULT_SETTINGS);
  const [personal, setPersonal] = useState<Partial<AdminSettings>>({});
  const [owner, setOwner] = useState("OWNER");
  const [emoji, setEmoji] = useState("♚");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const displayed = scope === "global" ? global : mergeSettings(global, personal);
  const settings = displayed;

  useEffect(() => {
    let active = true;
    fetch("/api/admin")
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        setUnlocked(Boolean(d?.ok));
        if (d?.settings) setGlobal(d.settings as AdminSettings);
        setPersonal(getPersonalSettings());
      })
      .catch(() => {})
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const update = (patch: Partial<AdminSettings>) => {
    if (scope === "global") {
      const next = { ...global, ...patch };
      setGlobal(next);
      void fetch("/api/admin", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      }).then(async (r) => {
        const d = (await r.json().catch(() => ({}))) as { settings?: AdminSettings };
        if (d?.settings) setGlobal(d.settings);
        void refreshGlobalSettings();
      });
    } else {
      const next = { ...getPersonalSettings(), ...patch };
      setPersonal(next);
      setPersonalSettings(patch);
    }
  };

  /** Pushes the typed message to every connected visitor. */
  const sendAnnouncement = async () => {
    const text = message.trim();
    if (!text) return;
    setSending(true);
    setSendError(null);
    setSent(false);
    try {
      const res = await fetch("/api/announcements/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, owner, emoji }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!data.ok) {
        setSendError(data.error ?? "Couldn't send the announcement.");
        return;
      }
      setSent(true);
      setMessage("");
      window.setTimeout(() => setSent(false), 3000);
    } catch {
      setSendError("Couldn't send the announcement.");
    } finally {
      setSending(false);
    }
  };

  const reset = () => {
    if (scope === "global") {
      update(DEFAULT_SETTINGS);
    } else {
      clearPersonalSettings();
      setPersonal({});
    }
  };

  const unlock = async () => {
    setError(null);
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (data.ok) {
      setUnlocked(true);
      // Pull the current global state now that the session is verified.
      void fetch("/api/admin")
        .then((r) => r.json())
        .then((d) => {
          if (d?.settings) setGlobal(d.settings as AdminSettings);
        })
        .catch(() => {});
      void refreshGlobalSettings();
    } else setError(data.error ?? "Incorrect code");
  };

  const lock = async () => {
    await fetch("/api/admin", { method: "DELETE" }).catch(() => {});
    setUnlocked(false);
    setCode("");
  };

  return (
    <main className="mx-auto min-h-screen max-w-3xl bg-background px-6 py-8 text-foreground">
      <Link href="/" className="text-sm text-muted-foreground">
        ← Menu
      </Link>
      <h1 className="mt-8 text-3xl font-bold">⚡ Admin Panel</h1>

      {!unlocked ? (
        <section className="mt-6 space-y-3">
          <p>Enter admin access code.</p>
          <input
            className="w-full rounded border p-3"
            type="password"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void unlock();
            }}
            placeholder="Access code"
          />
          <button className="menu-button" onClick={() => void unlock()} disabled={checking || !code}>
            Unlock
          </button>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </section>
      ) : (
        <section className="mt-6 space-y-5">
          {/* ---------- Scope ---------- */}
          <div className="admin-card">
            <h2 className="font-bold">🎯 Mode</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Choose who your changes apply to. Global mode hits every visitor (it is stored on the
              server), personal mode only affects this browser.
            </p>
            <div className="admin-grid mt-3">
              <button
                type="button"
                onClick={() => setScope("global")}
                className={`admin-chip ${scope === "global" ? "admin-chip-active" : ""}`}
              >
                🌍 Global — everybody
              </button>
              <button
                type="button"
                onClick={() => setScope("personal")}
                className={`admin-chip ${scope === "personal" ? "admin-chip-active" : ""}`}
              >
                🙋 Just me — this browser
              </button>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Currently editing:{" "}
              <span className="font-semibold text-foreground">
                {scope === "global" ? "Global" : "Personal"}
              </span>
              {scope === "personal" && Object.keys(personal).length > 0 && (
                <>
                  {" "}· {Object.keys(personal).length} personal override
                  {Object.keys(personal).length === 1 ? "" : "s"} active
                </>
              )}
            </p>
          </div>

          {/* ---------- Announcement ---------- */}
          <div className="admin-card">
            <h2 className="font-bold">📣 Announcement</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Type a message and hit send. It pops up on every open page for a few seconds, then
              disappears on its own.
            </p>

            <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto]">
              <label className="block">
                <span className="text-sm font-medium">Owner label</span>
                <input
                  className="mt-1 w-full rounded border bg-background p-2 text-sm"
                  value={owner}
                  maxLength={40}
                  onChange={(e) => setOwner(e.target.value)}
                  placeholder="OWNER"
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium">Emoji</span>
                <input
                  className="mt-1 w-20 rounded border bg-background p-2 text-center text-sm"
                  value={emoji}
                  maxLength={8}
                  onChange={(e) => setEmoji(e.target.value)}
                  placeholder="♚"
                />
              </label>
            </div>

            <label className="mt-3 block">
              <span className="text-sm font-medium">Message</span>
              <textarea
                className="mt-1 w-full rounded border bg-background p-2 text-sm"
                rows={2}
                maxLength={300}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void sendAnnouncement();
                  }
                }}
                placeholder="JANDELU I'M OPEN"
              />
            </label>

            <div className="admin-grid mt-3">
              {["♚", "👑", "✅", "⭐", "🔥", "🎉", "⚡", "🚀"].map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => setEmoji(e)}
                  className={`admin-chip ${emoji === e ? "admin-chip-active" : ""}`}
                >
                  {e}
                </button>
              ))}
            </div>

            <div className="mt-4 flex items-center gap-3">
              <button
                type="button"
                className="menu-button"
                onClick={() => void sendAnnouncement()}
                disabled={!message.trim() || sending}
              >
                {sending ? "Sending…" : "📨 Send to everybody"}
              </button>
              {sent && <span className="text-sm text-muted-foreground">Sent ✓</span>}
              {sendError && <span className="text-sm text-destructive">{sendError}</span>}
            </div>
          </div>

          {/* ---------- Weather ---------- */}
          <div className="admin-card">
            <h2 className="font-bold">🌦 Weather</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Repaints the whole app background and layers an animated sky over it.
            </p>
            <div className="admin-grid mt-3">
              {WEATHER_LIST.map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => update({ weather: w })}
                  className={`admin-chip ${settings.weather === w ? "admin-chip-active" : ""}`}
                >
                  <span className="text-lg">{WEATHER_ICON[w] ?? "🌈"}</span>
                  {w}
                </button>
              ))}
            </div>
            <label className="admin-toggle mt-4">
              <input
                type="checkbox"
                checked={settings.darkMode}
                onChange={(e) => update({ darkMode: e.target.checked })}
              />
              <span>🌙 Force dark mode</span>
            </label>
          </div>

          {/* ---------- Roll controls ---------- */}
          <div className="admin-card">
            <h2 className="font-bold">🎲 Roll controls</h2>

            <div className="mt-3">
              <p className="text-sm font-medium">Roll speed</p>
              <p className="text-xs text-muted-foreground">How fast the slot machine spins.</p>
              <div className="admin-grid mt-2">
                {SPEED_LIST.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => update({ rollSpeed: s })}
                    className={`admin-chip ${settings.rollSpeed === s ? "admin-chip-active" : ""}`}
                  >
                    {s}×
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4">
              <p className="text-sm font-medium">Force rarity</p>
              <p className="text-xs text-muted-foreground">
                Every roll lands on this tier. Yes, really.
              </p>
              <div className="admin-grid mt-2">
                {FORCE_LIST.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => update({ forceRarity: f.id })}
                    className={`admin-chip ${settings.forceRarity === f.id ? "admin-chip-active" : ""}`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="admin-toggle mt-4">
              <input
                type="checkbox"
                checked={settings.autoRoll}
                onChange={(e) => update({ autoRoll: e.target.checked })}
              />
              <span>🔁 Auto-roll forever</span>
            </label>

            <div className="mt-4">
              <p className="text-sm font-medium">Screen rumble</p>
              <p className="text-xs text-muted-foreground">Constant shake. Chaos.</p>
              <div className="admin-grid mt-2">
                {[0, 1, 2, 3].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => update({ shake: s })}
                    className={`admin-chip ${settings.shake === s ? "admin-chip-active" : ""}`}
                  >
                    {s === 0 ? "Off" : `💥 ${s}`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* ---------- Luck ---------- */}
          <div className="admin-card">
            <h2 className="font-bold">🍀 Luck boost</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Multiplies Rare+ drop weights on every roll. Higher tiers get boosted even more, so the
              really big numbers push rolls towards Godlike.
            </p>
            <div className="admin-grid mt-3">
              {LUCK_LIST.map((x) => (
                <button
                  key={x}
                  type="button"
                  onClick={() => update({ luckMultiplier: x })}
                  className={`admin-chip ${settings.luckMultiplier === x ? "admin-chip-active" : ""}`}
                >
                  {x.toLocaleString()}×
                </button>
              ))}
            </div>
          </div>

          {/* ---------- Events ---------- */}
          <div className="admin-card">
            <h2 className="font-bold">🎉 Event</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              A temporary luck multiplier layered on top of the base luck boost.
            </p>
            <div className="admin-grid mt-3">
              {EVENT_LIST.map((x) => (
                <button
                  key={x}
                  type="button"
                  onClick={() => update({ event: x })}
                  className={`admin-chip ${settings.event === x ? "admin-chip-active" : ""}`}
                >
                  {x}
                </button>
              ))}
            </div>
          </div>

          <div className="admin-grid">
            <button type="button" className="menu-button" onClick={reset}>
              Reset {scope === "global" ? "global" : "personal"} settings
            </button>
            <button type="button" className="menu-button" onClick={() => void lock()}>
              Lock panel
            </button>
          </div>
          <p className="text-xs text-muted-foreground">
            Access is verified on the server. Global settings are stored server-side and apply to
            every visitor; personal settings stay in this browser only.
          </p>
        </section>
      )}
    </main>
  );
}
