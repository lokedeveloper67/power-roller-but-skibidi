"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RARITY_CLASS } from "@/lib/rarity-style";
import { RARITY_LABEL, type Rarity, type Superpower } from "@/lib/superpower";
import { playNewTier, timelineFor } from "@/lib/sound";

export type SupremeRarity = "divine" | "eternal" | "infinity" | "oblivion" | "singularity";

const SUPREME: SupremeRarity[] = ["divine", "eternal", "infinity", "oblivion", "singularity"];

/** True for the five one-in-millions-and-up tiers that use this cutscene. */
export function isSupreme(rarity: Rarity): rarity is SupremeRarity {
  return (SUPREME as Rarity[]).includes(rarity);
}

type Stage = "omen" | "gather" | "breach" | "reveal";

type Cfg = {
  eyebrow: string;
  /** Text shown while building: omen, gather, breach. */
  lines: [string, string, string];
  subtitle: string;
  /** Canvas colours as "r, g, b" triples. */
  core: string;
  glow: string;
  rim: string;
};

const META: Record<SupremeRarity, Cfg> = {
  divine: {
    eyebrow: "Five million to one",
    lines: ["THE CLOUDS STOP MOVING", "SOMETHING IS DESCENDING", "THE SKY OPENS"],
    subtitle: "A seat that was never empty has been waiting for you",
    core: "255, 226, 138",
    glow: "255, 250, 222",
    rim: "255, 176, 44",
  },
  eternal: {
    eyebrow: "Ten million to one",
    lines: ["EVERY CLOCK STOPS", "TIME IS PULLING BACKWARD", "THE MOMENT BREAKS"],
    subtitle: "You are not in this second. You are in all of them",
    core: "150, 220, 255",
    glow: "226, 246, 255",
    rim: "84, 146, 255",
  },
  infinity: {
    eyebrow: "One hundred million to one",
    lines: ["THE ROOM REPEATS", "THE STAIRCASE HAS NO END", "YOU FALL THROUGH THE COPY"],
    subtitle: "The roll keeps happening inside itself",
    core: "204, 152, 255",
    glow: "244, 228, 255",
    rim: "136, 74, 255",
  },
  oblivion: {
    eyebrow: "Five hundred million to one",
    lines: ["THE LIGHT LEANS IN", "EVERYTHING IS BEING PULLED", "THE HORIZON SWALLOWS THE SKY"],
    subtitle: "Nothing comes back out of here. Not even the odds",
    core: "255, 72, 62",
    glow: "255, 168, 128",
    rim: "146, 12, 24",
  },
  singularity: {
    eyebrow: "One in a billion",
    lines: ["REALITY REPORTS AN ERROR", "THE SCREEN IS TEARING", "THE DROP TABLE BREAKS"],
    subtitle: "There is nothing above this. The ladder ends at your feet",
    core: "255, 255, 255",
    glow: "255, 255, 255",
    rim: "110, 255, 224",
  },
};

type Mote = { x: number; y: number; s: number; a: number };

function paint(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  tier: SupremeRarity,
  t: number,
  k: number,
  motes: Mote[],
) {
  const cfg = META[tier];
  const cx = w / 2;
  const cy = h / 2;

  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, w, h);

  const bloom = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.85);
  bloom.addColorStop(0, `rgba(${cfg.core}, ${0.08 + k * 0.22})`);
  bloom.addColorStop(0.45, `rgba(${cfg.rim}, 0.05)`);
  bloom.addColorStop(1, "rgba(0, 0, 0, 1)");
  ctx.fillStyle = bloom;
  ctx.fillRect(0, 0, w, h);

  if (tier === "divine") {
    const ox = cx;
    const oy = -h * 0.18;
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 30; i += 1) {
      const angle = (i / 30) * Math.PI * 2 + t * 0.08;
      const spread = 0.05 + 0.022 * Math.sin(t * 1.7 + i);
      const len = Math.max(w, h) * 1.8;
      const x1 = ox + Math.cos(angle - spread) * len;
      const y1 = oy + Math.sin(angle - spread) * len;
      const x2 = ox + Math.cos(angle + spread) * len;
      const y2 = oy + Math.sin(angle + spread) * len;
      const ray = ctx.createLinearGradient(ox, oy, (x1 + x2) / 2, (y1 + y2) / 2);
      const alpha = (0.05 + 0.1 * Math.abs(Math.sin(t * 1.3 + i * 0.7))) * (0.35 + k);
      ray.addColorStop(0, `rgba(${cfg.glow}, ${alpha})`);
      ray.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = ray;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.closePath();
      ctx.fill();
    }
    for (let i = 0; i < 4; i += 1) {
      const p = (t * 0.22 + i * 0.25) % 1;
      ctx.strokeStyle = `rgba(${cfg.core}, ${(1 - p) * 0.55 * (0.5 + k)})`;
      ctx.lineWidth = 2 + (1 - p) * 7;
      ctx.beginPath();
      ctx.arc(cx, cy, p * Math.max(w, h) * 0.9, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const m of motes) {
      const y = ((m.y + t * m.s * 0.05) % 1) * h;
      const x = m.x * w + Math.sin(t * 0.9 + m.a) * 14;
      const size = 1 + m.s * 2.4;
      ctx.fillStyle = `rgba(${cfg.glow}, ${0.25 + m.s * 0.45})`;
      ctx.fillRect(x, y, size, size * 2.4);
    }
  } else if (tier === "eternal") {
    ctx.globalCompositeOperation = "lighter";
    const unit = Math.min(w, h);
    for (let i = 0; i < 9; i += 1) {
      const r = (0.12 + i * 0.1) * unit * (0.82 + k * 0.4);
      const rot = t * (i % 2 === 0 ? 1 : -1) * (0.22 + i * 0.06);
      ctx.strokeStyle = `rgba(${cfg.core}, ${0.5 - i * 0.045})`;
      ctx.lineWidth = i === 0 ? 3 : 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      const ticks = 12 + i * 4;
      for (let j = 0; j < ticks; j += 1) {
        const a = rot + (j / ticks) * Math.PI * 2;
        const inner = r - (j % 3 === 0 ? 18 : 9);
        ctx.strokeStyle = `rgba(${cfg.glow}, ${0.42 - i * 0.035})`;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
        ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        ctx.stroke();
      }
    }
    for (const m of motes) {
      const a = m.a + t * (0.35 + m.s);
      const rr = ((m.y + t * 0.018 * (1 + m.s)) % 1) * unit * 0.62;
      ctx.fillStyle = `rgba(${cfg.glow}, ${0.55 * (1 - rr / (unit * 0.62))})`;
      ctx.fillRect(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 2.2, 2.2);
    }
  } else if (tier === "infinity") {
    ctx.globalCompositeOperation = "lighter";
    const unit = Math.min(w, h);
    for (let i = 0; i < 28; i += 1) {
      const p = (i / 28 + t * 0.2) % 1;
      const size = unit * 0.02 + Math.pow(p, 3) * unit * 0.42;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(p * 1.4 + t * 0.14);
      ctx.strokeStyle = `rgba(${cfg.core}, ${0.1 + p * 0.5})`;
      ctx.lineWidth = 1 + p * 2.4;
      ctx.strokeRect(-size, -size, size * 2, size * 2);
      ctx.restore();
    }
    const R = unit * (0.1 + 0.02 * Math.sin(t * 1.5));
    ctx.strokeStyle = `rgba(${cfg.glow}, ${0.5 + 0.28 * Math.sin(t * 2)})`;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx - R, cy, R, 0, Math.PI * 2);
    ctx.arc(cx + R, cy, R, 0, Math.PI * 2);
    ctx.stroke();
    for (const m of motes) {
      const a = m.a + t * 0.05;
      const r0 = m.x * unit * 0.7;
      const r1 = r0 + 30 + m.s * 70;
      ctx.strokeStyle = `rgba(${cfg.core}, ${0.15 + m.s * 0.35})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.stroke();
    }
  } else if (tier === "oblivion") {
    const horizon = Math.min(w, h) * (0.1 + k * 0.26);
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 30; i += 1) {
      const rr = horizon * (1.3 + i * 0.16);
      ctx.strokeStyle = `rgba(${cfg.core}, ${0.55 / (1 + i * 0.12)})`;
      ctx.lineWidth = Math.max(1, 5 - i * 0.12);
      ctx.beginPath();
      ctx.ellipse(cx, cy, rr, rr * 0.3, t * (0.5 + i * 0.04), 0, Math.PI * 1.6);
      ctx.stroke();
    }
    for (const m of motes) {
      const life = (m.a + t * (0.22 + m.s * 0.35)) % 1;
      const rr = horizon * (3.2 * (1 - life) + 1);
      const ang = m.x * Math.PI * 2 + life * 5.2;
      const x = cx + Math.cos(ang) * rr;
      const y = cy + Math.sin(ang) * rr * 0.32;
      const size = 1.5 + m.s * 2.2;
      ctx.fillStyle = `rgba(${cfg.glow}, ${Math.min(1, life * 1.5) * 0.9})`;
      ctx.fillRect(x, y, size, size);
    }
    ctx.globalCompositeOperation = "source-over";
    const disk = ctx.createRadialGradient(cx, cy, horizon * 0.65, cx, cy, horizon * 1.4);
    disk.addColorStop(0, `rgba(${cfg.rim}, 0.95)`);
    disk.addColorStop(0.5, `rgba(${cfg.core}, 0.22)`);
    disk.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = disk;
    ctx.beginPath();
    ctx.arc(cx, cy, horizon * 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#000";
    ctx.beginPath();
    ctx.arc(cx, cy, horizon, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = `rgba(${cfg.rim}, 0.22)`;
    ctx.lineWidth = 1;
    for (let i = 0; i < 24; i += 1) {
      const y0 = (i / 24) * h;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 18) {
        const y = y0 + Math.sin(x * 0.012 + t * 3 + i) * (10 + k * 44);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 24; i += 1) {
      const x0 = (i / 24) * w;
      ctx.beginPath();
      for (let y = 0; y <= h; y += 18) {
        const x = x0 + Math.cos(y * 0.01 + t * 2.4 + i) * (8 + k * 34);
        if (y === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    const bars = 8 + Math.floor(k * 26);
    for (let i = 0; i < bars; i += 1) {
      const y = Math.random() * h;
      const bh = 2 + Math.random() * 22;
      const dx = (Math.random() - 0.5) * (30 + k * 240);
      const col = Math.random() > 0.5 ? cfg.core : cfg.rim;
      ctx.fillStyle = `rgba(${col}, ${0.08 + Math.random() * 0.3})`;
      ctx.fillRect(dx, y, w, bh);
    }
    for (const m of motes) {
      const a = m.a + t * 0.55;
      const rr = (m.x * 0.85 + 0.06) * Math.max(w, h);
      ctx.save();
      ctx.translate(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      ctx.rotate(a * 2);
      ctx.fillStyle = `rgba(${cfg.glow}, 0.45)`;
      ctx.fillRect(0, 0, 14 + m.s * 28, 2 + m.s * 4);
      ctx.restore();
    }
  }

  ctx.globalCompositeOperation = "source-over";
}

export function SupremeCutscene({
  power,
  odds,
  onDone,
}: {
  power: Superpower;
  odds: string;
  onDone: () => void;
}) {
  const tier: SupremeRarity = isSupreme(power.rarity) ? power.rarity : "singularity";
  const meta = META[tier];
  const T = timelineFor(power.rarity);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stage, setStage] = useState<Stage>("omen");
  const [canContinue, setCanContinue] = useState(false);
  const finished = useRef(false);
  const stopSound = useRef<() => void>(() => {});
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    stopSound.current();
    doneRef.current();
  }, []);

  // Stage timeline and score share the pacing defined in lib/sound.
  useEffect(() => {
    stopSound.current = playNewTier(power.rarity);
    const timers: number[] = [];
    const at = (seconds: number, fn: () => void) =>
      timers.push(window.setTimeout(fn, Math.max(0, seconds * 1000)));

    at(T.gather, () => setStage("gather"));
    at(T.breach, () => setStage("breach"));
    at(T.reveal, () => setStage("reveal"));
    at(T.continue, () => setCanContinue(true));
    at(T.end, finish);

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" || event.key === "Enter") finish();
    };
    window.addEventListener("keydown", onKey);

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      window.removeEventListener("keydown", onKey);
      stopSound.current();
    };
  }, [power.rarity, T.gather, T.breach, T.reveal, T.continue, T.end, finish]);

  // Canvas loop: one scene per tier, all driven by elapsed time.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => {
      canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
      canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
    };
    resize();
    window.addEventListener("resize", resize);

    const motes: Mote[] = Array.from({ length: 140 }, () => ({
      x: Math.random(),
      y: Math.random(),
      s: 0.25 + Math.random(),
      a: Math.random() * Math.PI * 2,
    }));

    let raf = 0;
    const start = performance.now();
    const loop = (now: number) => {
      const t = (now - start) / 1000;
      const k = Math.min(1, t / Math.max(0.5, T.reveal));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paint(ctx, canvas.width / dpr, canvas.height / dpr, tier, t, k, motes);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [tier, T.reveal]);

  const revealed = stage === "reveal";
  const stageLine =
    stage === "omen" ? meta.lines[0] : stage === "gather" ? meta.lines[1] : meta.lines[2];

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 70, background: "#000", overflow: "hidden" }}>
      <canvas
        ref={canvasRef}
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }}
      />
      <div
        aria-hidden
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(ellipse at center, rgba(${meta.core}, 0.14), rgba(0, 0, 0, 0.88) 74%)`,
          pointerEvents: "none",
        }}
      />
      {revealed && <div className="supreme-flash" aria-hidden />}
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "0.7rem",
          padding: "2rem",
          textAlign: "center",
        }}
      >
        <p
          style={{
            margin: 0,
            fontSize: "0.68rem",
            letterSpacing: "0.5em",
            textTransform: "uppercase",
            color: `rgba(${meta.glow}, 0.85)`,
          }}
        >
          {meta.eyebrow}
        </p>
        <p
          style={{
            margin: 0,
            fontSize: "clamp(0.8rem, 2.2vw, 1.1rem)",
            letterSpacing: "0.35em",
            textTransform: "uppercase",
            color: "rgba(255, 255, 255, 0.72)",
            opacity: revealed ? 0 : 1,
            transition: "opacity 600ms ease",
          }}
        >
          {stageLine}
        </p>
        <h1
          className={RARITY_CLASS[power.rarity]}
          style={{
            margin: 0,
            fontSize: "clamp(2.2rem, 11vw, 6.5rem)",
            fontWeight: 900,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            lineHeight: 1,
            opacity: revealed ? 1 : 0,
            transform: revealed ? "scale(1)" : "scale(0.86)",
            transition: "opacity 900ms ease, transform 900ms cubic-bezier(0.2, 0.9, 0.2, 1)",
            filter: `drop-shadow(0 0 28px rgba(${meta.core}, 0.8))`,
          }}
        >
          {RARITY_LABEL[power.rarity]}
        </h1>
        <p
          style={{
            margin: 0,
            opacity: revealed ? 1 : 0,
            transition: "opacity 700ms 200ms ease",
            color: "rgba(255, 255, 255, 0.66)",
            fontSize: "0.9rem",
          }}
        >
          {meta.subtitle}
        </p>
        <p
          style={{
            margin: "0.5rem 0 0",
            opacity: revealed ? 1 : 0,
            transition: "opacity 700ms 350ms ease",
            fontSize: "clamp(1rem, 2.6vw, 1.6rem)",
            fontWeight: 700,
            color: "#fff",
          }}
        >
          {power.name}
        </p>
        <p
          style={{
            margin: 0,
            maxWidth: "34rem",
            opacity: revealed ? 1 : 0,
            transition: "opacity 700ms 500ms ease",
            color: "rgba(255, 255, 255, 0.7)",
            fontSize: "0.95rem",
          }}
        >
          {power.description}
        </p>
        <p
          style={{
            margin: "0.25rem 0 0",
            opacity: revealed ? 1 : 0,
            transition: "opacity 700ms 650ms ease",
            fontSize: "0.7rem",
            letterSpacing: "0.4em",
            textTransform: "uppercase",
            color: `rgba(${meta.glow}, 0.9)`,
          }}
        >
          {odds}
        </p>
        <button
          type="button"
          onClick={finish}
          style={{
            marginTop: "1.1rem",
            opacity: canContinue ? 1 : 0,
            pointerEvents: canContinue ? "auto" : "none",
            transition: "opacity 500ms ease",
            padding: "0.6rem 1.7rem",
            borderRadius: 999,
            border: `1px solid rgba(${meta.glow}, 0.6)`,
            background: `rgba(${meta.core}, 0.14)`,
            color: "#fff",
            fontSize: "0.72rem",
            letterSpacing: "0.3em",
            textTransform: "uppercase",
            cursor: "pointer",
          }}
        >
          Continue
        </button>
      </div>
    </div>
  );
}
