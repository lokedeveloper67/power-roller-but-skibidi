"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { RARITY_LABEL, type Rarity, type Superpower } from "@/lib/superpower";
import { formatDropRate, formatOddsLabel } from "@/lib/odds";
import { RARITY_CLASS } from "@/lib/rarity-style";
import { addToCollection, type Mode } from "@/lib/collection";
import { addRolledPower, formatLuckBonus, getEquippedGear, type Gear } from "@/lib/gears";
import { addInventoryPower } from "@/lib/inventory";
import { spinSchedule } from "@/lib/spin";
import { isMuted, playTick, playBeyondSettle, playGodlikeSettle, playTranscendentSettle, playWin, setMuted } from "@/lib/sound";
import { TranscendentCutscene } from "@/components/TranscendentCutscene";
import { BeyondCutscene } from "@/components/BeyondCutscene";
import { GodlikeCutscene } from "@/components/GodlikeCutscene";
import { NewTierCutscene } from "@/components/NewTierCutscene";
import { SupremeCutscene, isSupreme } from "@/components/SupremeCutscene";
import { recordRoll, useAuth } from "@/lib/auth";
import { EVENT_LUCK, isRarityId } from "@/lib/admin-settings";
import { useAdminSettings } from "@/lib/use-admin-settings";


type Phase = "idle" | "spinning" | "landed";

const rand = (min: number, max: number) => min + Math.random() * (max - min);

function makeParticles() {
  return Array.from({ length: 22 }, () => ({
    "--x": `${rand(0, 100)}%`,
    "--size": `${rand(3, 8)}px`,
    "--dur": `${rand(1.8, 3.4)}s`,
    "--delay": `${rand(0, 2.5)}s`,
  })) as CSSProperties[];
}

function makeConfetti() {
  return Array.from({ length: 90 }, () => {
    const angle = rand(0, Math.PI * 2);
    const dist = rand(180, 620);
    return {
      "--dx": `${Math.cos(angle) * dist}px`,
      "--dy": `${Math.sin(angle) * dist + rand(80, 260)}px`,
      "--rot": `${rand(-720, 720)}deg`,
      "--delay": `${rand(0, 0.15)}s`,
    } as CSSProperties;
  });
}

export function PowerRoller({
  generate,
  label,
  mode,
}: {
  generate: (luckMultiplier?: number, forceRarity?: Rarity) => Superpower;
  label: string;
  mode: Mode;
}) {
  const [shown, setShown] = useState<Superpower | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [shake, setShake] = useState(false);
  const [particles, setParticles] = useState<CSSProperties[]>([]);
  const [confetti, setConfetti] = useState<CSSProperties[]>([]);
  const [blackout, setBlackout] = useState(false);
  const [muted, setMutedState] = useState(false);
  const [cutscene, setCutscene] = useState<Superpower | null>(null);
  const [gear, setGear] = useState<Gear | null>(null);
  const { settings: admin, global, personal } = useAdminSettings();
  const timers = useRef<number[]>([]);
  const { user, profile, ready, setRollCount } = useAuth();

  useEffect(() => {
    setMutedState(isMuted());
    setGear(getEquippedGear());
  }, []);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));

  // Same luck the roll uses, so the odds we print match the odds we rolled against.
  const luck = (gear?.luckMultiplier ?? 1) * admin.luckMultiplier * (EVENT_LUCK[admin.event] ?? 1);
  const forcedRarity = isRarityId(admin.forceRarity) ? admin.forceRarity : null;
  const oddsFor = (rarity: Rarity) => formatOddsLabel(rarity, luck, forcedRarity === rarity);

  const spin = () => {
    if (phase === "spinning") return;
    setPhase("spinning");
    setConfetti([]);
    setParticles([]);
    setBlackout(false);
    const speed = gear?.speedBonus ?? 0;
    const force = forcedRarity ?? undefined;
    const final = generate(luck, force);
    // Admin roll speed divides the spin duration (8x = eight times faster).
    const adminSpeed = Math.max(0.25, admin.rollSpeed);
    const delays = spinSchedule(Math.max(120, Math.round(2600 * (1 - speed) / adminSpeed)));
    let elapsed = 0;
    delays.forEach((delay, i) => {
      elapsed += delay;
      later(() => {
        setShown(generate(luck, force));
        playTick(i / delays.length);
      }, elapsed);
    });
    later(() => {
      addToCollection(mode, final.key);
      addRolledPower(final.rarity);
      // Every landed roll becomes an item the Fuse Machine can burn.
      addInventoryPower(final, mode);
      if (user) void recordRoll().then((count) => count !== null && setRollCount(count));
      if (final.rarity === "transcendent" || final.rarity === "beyond" || final.rarity === "godlike" || final.rarity === "unworldly" || final.rarity === "cataclysmic" || final.rarity === "cosmic" || final.rarity === "how" || final.rarity === "holy" || isSupreme(final.rarity)) {
        // The cutscene takes over; the box reveals the power when it closes.
        setCutscene(final);
        timers.current = [];
        return;
      }
      setShown(final);
      setPhase("landed");
      playWin(final.rarity);
      if (final.rarity === "legendary") setParticles(makeParticles());
      if (final.rarity === "mythic") {
        // Let the power-up riser play, then shake + confetti on the drop.
        later(() => {
          setShake(true);
          setConfetti(makeConfetti());
          later(() => setShake(false), 600);
          later(() => setConfetti([]), 2200);
        }, 450);
      }
      if (final.rarity === "secret") {
        // Lights go out, heartbeat plays, then the slam: shake + dark confetti.
        setBlackout(true);
        later(() => {
          setShake(true);
          setConfetti(makeConfetti());
          later(() => setShake(false), 600);
          later(() => setConfetti([]), 2200);
        }, 900);
        later(() => setBlackout(false), 1700);
      }
      timers.current = [];
    }, elapsed + 250);
  };

  // Auto-roll keeps the button pressed once a roll has landed.
  useEffect(() => {
    if (!admin.autoRoll || phase !== "landed") return;
    const id = window.setTimeout(() => {
      if (phase === "landed") spin();
    }, 900);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [admin.autoRoll, phase, shown]);

  const endCutscene = () => {
    const final = cutscene;
    setCutscene(null);
    if (!final) return;
    setShown(final);
    setPhase("landed");
    if (final.rarity === "beyond") playBeyondSettle();
    else if (final.rarity === "godlike") playGodlikeSettle();
    else if (final.rarity === "transcendent") playTranscendentSettle();
    else playWin(final.rarity);
    setShake(true);
    setConfetti(makeConfetti());
    later(() => setShake(false), 600);
    later(() => setConfetti([]), 2400);
  };

  const landed = phase === "landed" && shown ? shown : null;
  const nameClass =
    landed?.rarity === "godlike"
      ? "text-godlike-name"
      : landed?.rarity === "beyond"
        ? "text-beyond-name"
        : landed?.rarity === "mythic"
          ? "text-mythic-rainbow"
          : landed?.rarity === "secret"
            ? "text-secret-glitch"
            : landed?.rarity === "transcendent"
              ? "text-transcendent-name"
              : shown
                ? RARITY_CLASS[shown.rarity]
                : "";

  return (
    <main
      className={`relative flex min-h-screen flex-col items-center justify-center gap-12 overflow-hidden bg-background px-6 text-center ${shake ? "screen-shake" : ""} ${admin.shake > 0 ? `admin-rumble-${admin.shake}` : ""}`}
    >
      <Link href="/" className="absolute left-6 top-6 text-sm text-muted-foreground hover:text-foreground">
        ← Menu
      </Link>
      {(global.luckMultiplier !== 1 || global.event !== "None") && (
        <p className="absolute left-1/2 top-24 -translate-x-1/2 rounded-full border border-power bg-muted px-4 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-power">
          🌍 Global · {global.luckMultiplier.toLocaleString()}× luck
          {global.event !== "None" && personal.event === undefined ? ` · ${global.event}` : ""}
        </p>
      )}
      {admin.event !== "None" && (personal.event !== undefined || global.event === "None") && (
        <p className="absolute left-1/2 top-40 -translate-x-1/2 rounded-full border border-power bg-muted px-4 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-power">
          {admin.event} · {EVENT_LUCK[admin.event] ?? 1}× luck
        </p>
      )}
      {(admin.forceRarity !== "none" || admin.rollSpeed !== 1) && (
        <p className="absolute bottom-24 left-1/2 -translate-x-1/2 rounded-full border border-border bg-muted px-4 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          {admin.forceRarity !== "none" && `forced: ${admin.forceRarity}`}
          {admin.forceRarity !== "none" && admin.rollSpeed !== 1 && " · "}
          {admin.rollSpeed !== 1 && `${admin.rollSpeed}× speed`}
        </p>
      )}
      {Object.keys(personal).length > 0 && (
        <p className="absolute bottom-32 left-1/2 -translate-x-1/2 rounded-full border border-border bg-muted px-4 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          🙋 personal overrides active
        </p>
      )}
      <div className="absolute top-6 flex flex-col items-center gap-1">
        <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">{label}</p>
        {gear && (
          <Link href="/gears" className="text-xs text-muted-foreground hover:text-foreground">
            ⚙️ {gear.name} ({formatLuckBonus(gear.luckMultiplier)}
            {gear.speedBonus > 0 ? ` · ${Math.round(gear.speedBonus * 100)}% faster` : ""})
          </Link>
        )}
      </div>
      <button
        type="button"
        className="sound-toggle"
        onClick={() => {
          setMuted(!muted);
          setMutedState(!muted);
        }}
      >
        {muted ? "🔇 Sound off" : "🔊 Sound on"}
      </button>

      <button
        type="button"
        onClick={spin}
        disabled={phase === "spinning"}
        aria-label="Get a superpower"
        className="power-button"
      />

      <div
        key={landed ? `landed-${landed.key}-${landed.name}` : "slot"}
        className={`slot-box ${landed ? `aura-${landed.rarity}` : ""}`}
        aria-live="polite"
      >
        {particles.map((style, i) => (
          <span key={i} className="particle" style={style} />
        ))}
        <div className="slot-content">
          {shown ? (
            <>
              <p className={`text-sm font-semibold uppercase tracking-[0.25em] ${RARITY_CLASS[shown.rarity]}`}>
                {RARITY_LABEL[shown.rarity]}
                {landed && (
                  <span className="ml-2 opacity-70">
                    · {formatDropRate(landed.rarity, luck)} drop rate
                  </span>
                )}
              </p>
              <h1
                className={`mt-2 text-4xl font-bold tracking-tight sm:text-5xl ${nameClass} ${phase === "spinning" ? "slot-blur" : ""}`}
              >
                {shown.name}
              </h1>
              <p className={`mt-4 text-lg text-muted-foreground ${phase === "spinning" ? "invisible" : ""}`}>
                {shown.description}
              </p>
            </>
          ) : (
            <p className="text-5xl font-bold text-muted-foreground">?</p>
          )}
        </div>
      </div>

      {ready && (
        <p className="absolute bottom-6 text-sm text-muted-foreground">
          {profile ? (
            <>
              {profile.username} · {profile.roll_count} rolls ·{" "}
              <Link href="/leaderboard" className="hover:text-foreground">
                🏆 Leaderboard
              </Link>
            </>
          ) : (
            <>
              <Link href="/auth" className="font-semibold text-power hover:underline">
                Sign in
              </Link>{" "}
              to get on the 🏆 leaderboard
            </>
          )}
        </p>
      )}

      {blackout && <div className="secret-blackout" aria-hidden />}

      {cutscene && cutscene.rarity === "beyond" && (
        <BeyondCutscene
          power={cutscene}
          mode={mode}
          odds={oddsFor(cutscene.rarity)}
          onDone={endCutscene}
        />
      )}

      {cutscene && cutscene.rarity === "godlike" && (
        <GodlikeCutscene
          power={cutscene}
          mode={mode}
          odds={oddsFor(cutscene.rarity)}
          onDone={endCutscene}
        />
      )}

      {cutscene && cutscene.rarity === "transcendent" && (
        <TranscendentCutscene
          power={cutscene}
          mode={mode}
          odds={oddsFor(cutscene.rarity)}
          onDone={endCutscene}
        />
      )}

      {cutscene && (cutscene.rarity === "unworldly" || cutscene.rarity === "cataclysmic" || cutscene.rarity === "cosmic" || cutscene.rarity === "how" || cutscene.rarity === "holy") && (
        <NewTierCutscene
          power={cutscene}
          odds={oddsFor(cutscene.rarity)}
          onDone={endCutscene}
        />
      )}

      {cutscene && isSupreme(cutscene.rarity) && (
        <SupremeCutscene
          power={cutscene}
          odds={oddsFor(cutscene.rarity)}
          onDone={endCutscene}
        />
      )}

      {confetti.length > 0 && (
        <div className="confetti-layer" aria-hidden>
          {confetti.map((style, i) => (
            <span key={i} className={`confetti ${
                landed?.rarity === "secret"
                  ? `confetti-secret-${i % 2}`
                  : landed?.rarity === "transcendent"
                    ? `confetti-prism-${i % 5}`
                    : landed?.rarity === "beyond"
                      ? `confetti-beyond-${i % 4}`
                      : landed?.rarity === "godlike"
                        ? `confetti-godlike-${i % 4}`
                        : `confetti-${i % 5}`
              }`} style={style} />
          ))}
        </div>
      )}
    </main>
  );
}
