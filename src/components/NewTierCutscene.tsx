"use client";

import { useEffect, useRef, useState } from "react";
import type { Superpower } from "@/lib/superpower";

type NewTier = "unworldly" | "cataclysmic" | "cosmic" | "how";

const TITLES: Record<NewTier, string> = {
  unworldly: "UNWORLDLY",
  cataclysmic: "CATACLYSMIC",
  cosmic: "COSMIC",
  how: "HOW",
};

const SUBTITLES: Record<NewTier, string> = {
  unworldly: "Dragged beyond the edge of reality",
  cataclysmic: "The world is coming apart",
  cosmic: "A journey past the atmosphere",
  how: "That should not have happened.",
};

export function NewTierCutscene({
  power,
  odds,
  onDone,
}: {
  power: Superpower;
  odds: string;
  onDone: () => void;
}) {
  const rarity = power.rarity as NewTier;
  const [revealed, setRevealed] = useState(false);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const finished = useRef(false);

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    doneRef.current();
  };

  useEffect(() => {
    const revealTimer = window.setTimeout(() => setRevealed(true), 6400);
    const finishTimer = window.setTimeout(finish, 10500);
    return () => {
      window.clearTimeout(revealTimer);
      window.clearTimeout(finishTimer);
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" || (revealed && (event.key === "Enter" || event.key === " "))) {
        finish();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [revealed]);

  return (
    <section
      className={`ntc-root ntc-${rarity}`}
      role="dialog"
      aria-label={`${TITLES[rarity]} rarity cutscene`}
      onClick={revealed ? finish : undefined}
    >
      <div className="ntc-scene" aria-hidden="true">
        {rarity === "unworldly" && (
          <>
            <div className="ntc-stars" />
            <div className="ntc-blackhole">
              <span className="ntc-hole-ring ntc-hole-ring-one" />
              <span className="ntc-hole-ring ntc-hole-ring-two" />
              <span className="ntc-hole-core" />
            </div>
            <div className="ntc-pull-lines" />
            <div className="ntc-aura ntc-aura-purple" />
          </>
        )}
        {rarity === "cataclysmic" && (
          <>
            <div className="ntc-decay-world" />
            <div className="ntc-decay-shards" />
            <div className="ntc-decay-glitch" />
            <div className="ntc-aura ntc-aura-red" />
          </>
        )}
        {rarity === "cosmic" && (
          <>
            <div className="ntc-cosmic-sky" />
            <div className="ntc-earth-horizon" />
            <div className="ntc-camera-rise">
              <div className="ntc-galaxy" />
              <div className="ntc-cosmic-rings" />
            </div>
            <div className="ntc-aura ntc-aura-cosmic" />
          </>
        )}
        {rarity === "how" && (
          <>
            <div className="ntc-how-void" />
            <div className="ntc-how-glitch" />
            <div className="ntc-how-sigil">?</div>
            <div className="ntc-aura ntc-aura-how" />
          </>
        )}
      </div>

      <div className="ntc-copy">
        <p className="ntc-eyebrow">{rarity === "how" ? "UNRECORDED EVENT" : "RARE ROLL EVENT"}</p>
        <h2 className="ntc-title">{TITLES[rarity]}</h2>
        <p className="ntc-subtitle">{SUBTITLES[rarity]}</p>
        <div className={`ntc-reveal ${revealed ? "ntc-reveal-visible" : ""}`}>
          <p className="ntc-power-name">{power.name}</p>
          <p className="ntc-power-description">{power.description}</p>
          <p className="ntc-odds">{odds}</p>
        </div>
      </div>

      <button type="button" className="ntc-skip" onClick={(event) => { event.stopPropagation(); finish(); }}>
        Skip ✕
      </button>
      {revealed && <button type="button" className="ntc-continue" onClick={(event) => { event.stopPropagation(); finish(); }}>Continue ↗</button>}
    </section>
  );
}
