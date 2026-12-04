"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RARITY_LABEL, type Rarity, type Superpower } from "@/lib/superpower";
import { MODE_LISTS, type Mode } from "@/lib/collection";
import { playBeyond, playTick, BEYOND_TIMELINE as T } from "@/lib/sound";

type Stage = "unfold" | "tear" | "void" | "reveal";

const CLIMB: Rarity[] = ["common", "rare", "legendary", "mythic", "secret", "transcendent", "beyond"];
const CLIMB_CLASS: Record<string, string> = {
  common: "bx-cycle-common",
  rare: "bx-cycle-rare",
  legendary: "bx-cycle-legendary",
  mythic: "bx-cycle-mythic",
  secret: "bx-cycle-secret",
  transcendent: "bx-cycle-transcendent",
  beyond: "bx-cycle-beyond",
};
const TITLE = "BEYOND";
const GLYPHS = "█▓▒░#@%&$?!*<>/\\[]{}";

const ease = (k: number) => 1 - Math.pow(1 - k, 3);
const clamp = (v: number) => Math.min(1, Math.max(0, v));

interface Shard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  w: number;
  h: number;
  hue: number;
  depth: number;
}
interface Frame {
  z: number;
  drift: number;
  broken: boolean;
  hue: number;
}

/**
 * The Beyond cutscene. Reality tears open: a wireframe tunnel shatters into
 * drifting fragments, everything collapses into a seam of light, and the power
 * burns in through the rift.
 */
export function BeyondCutscene({
  power,
  mode,
  odds,
  onDone,
}: {
  power: Superpower;
  mode: Mode;
  odds: string;
  onDone: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const shakeRef = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState<Stage>("unfold");
  const [cycle, setCycle] = useState<{ name: string; rarity: Rarity } | null>(null);
  const [scramble, setScramble] = useState("");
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

  // Stage timeline, name cycling and sound.
  useEffect(() => {
    stopSound.current = playBeyond();
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
    at(T.tear * 1000, () => setStage("tear"));
    at(T.void * 1000, () => setStage("void"));
    at(T.reveal * 1000, () => setStage("reveal"));
    at(T.continue * 1000, () => setCanContinue(true));
    at(T.end * 1000, finish);

    // Names climb through every rarity as the tunnel starts to break apart.
    const list = MODE_LISTS[mode].list;
    const climbMs = (T.void - T.tear) * 1000;
    let elapsed = 0;
    let delay = 190;
    while (elapsed + delay < climbMs) {
      elapsed += delay;
      const progress = elapsed / climbMs;
      const rarity = CLIMB[Math.min(CLIMB.length - 1, Math.floor(progress * CLIMB.length))] ?? "common";
      const pool = list[rarity] ?? list.common ?? [];
      const entry = pool[Math.floor(Math.random() * pool.length)];
      at(T.tear * 1000 + elapsed, () => {
        setCycle({ name: entry?.[0] ?? "???", rarity });
        playTick(1 - progress);
      });
      delay = Math.max(40, delay * 0.86);
    }

    // Scrambled glyphs while the world comes apart.
    const scrambleId = window.setInterval(() => {
      setScramble(
        Array.from({ length: TITLE.length }, () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)]).join(""),
      );
    }, 45);
    at(T.reveal * 1000, () => window.clearInterval(scrambleId));

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      window.clearInterval(scrambleId);
      stopSound.current();
    };
  }, [mode, finish]);

  // Keyboard: Escape skips, Enter/Space continues once allowed.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
      if ((e.key === "Enter" || e.key === " ") && canContinue) finish();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canContinue, finish]);

  // Canvas: fracturing tunnel → shattered fragments → collapsing void → prismatic rift.
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    let dpr = 1;
    const shards: Shard[] = [];
    const frames: Frame[] = [];
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    // Initial tunnel frames receding into the distance.
    for (let i = 0; i < 14; i++) {
      frames.push({
        z: i / 14,
        drift: Math.random() * Math.PI * 2,
        broken: false,
        hue: 280 + Math.random() * 80,
      });
    }

    const cx = () => w / 2;
    const cy = () => h / 2;

    const startTime = performance.now();
    let raf = 0;

    const frame = (now: number) => {
      const T0 = (now - startTime) / 1000;

      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#05010c";
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";

      let shake = 0;

      // ---------- Tunnel frames ----------
      const tunnelDur = T.void - T.unfold;
      const tunnelK = clamp(T0 / tunnelDur);
      if (T0 < T.void) {
        const breakUp = clamp((T0 - T.tear) / Math.max(0.001, T.void - T.tear));
        for (const f of frames) {
          // Frames rush toward the viewer, then stop dead at the void.
          const z = (f.z + (1 - tunnelK) * 0.9) % 1;
          const scale = 0.08 + Math.pow(1 - z, 2.4) * 1.15;
          const rw = w * 0.42 * scale;
          const rh = h * 0.42 * scale;
          const wob = Math.sin(T0 * 1.4 + f.drift) * 12 * (1 - z);
          const x = cx() + wob;
          const y = cy() + Math.cos(T0 * 1.1 + f.drift) * 8 * (1 - z);
          const alpha = (1 - z) * 0.55 * (1 - breakUp * 0.5);
          if (alpha <= 0.01) continue;
          const hue = f.hue;
          ctx.strokeStyle = `hsla(${hue}, 100%, 62%, ${alpha})`;
          ctx.lineWidth = Math.max(1, 3 * (1 - z));
          ctx.strokeRect(x - rw / 2, y - rh / 2, rw, rh);

          // Shatter: the frame breaks into flying shards.
          if (breakUp > 0.25 && !f.broken && Math.random() < 0.16) {
            f.broken = true;
            const pieces = 4 + Math.floor(Math.random() * 4);
            for (let i = 0; i < pieces; i++) {
              shards.push({
                x: x + (Math.random() - 0.5) * rw,
                y: y + (Math.random() - 0.5) * rh,
                vx: (Math.random() - 0.5) * 320,
                vy: (Math.random() - 0.5) * 260,
                rot: Math.random() * Math.PI,
                vr: (Math.random() - 0.5) * 7,
                w: rw * (0.12 + Math.random() * 0.3),
                h: rh * (0.08 + Math.random() * 0.22),
                hue: hue + (Math.random() - 0.5) * 50,
                depth: 0.4 + Math.random() * 0.6,
              });
            }
          }
        }
      }

      // ---------- Shards ----------
      // Past the void, shards are dragged back to the centre, harder and harder.
      const shardPull = T0 < T.void ? 1 : 1 + (T0 - T.void) * 1.1;
      for (let i = shards.length - 1; i >= 0; i--) {
        const s = shards[i];
        if (!s) continue;
        s.x += s.vx * (1 / 60) * s.depth;
        s.y += s.vy * (1 / 60) * s.depth;
        s.rot += s.vr * (1 / 60);
        // Past the void, shards are dragged back to the centre.
        if (T0 > T.void) {
          const dx = cx() - s.x;
          const dy = cy() - s.y;
          const pull = shardPull * 340 * s.depth;
          s.x += (dx / (Math.hypot(dx, dy) + 1)) * (pull / 60);
          s.y += (dy / (Math.hypot(dx, dy) + 1)) * (pull / 60);
          s.w *= 0.985;
          s.h *= 0.985;
        }
        if (s.w < 0.6 || Math.hypot(s.x - cx(), s.y - cy()) < 12) {
          shards.splice(i, 1);
          continue;
        }
        const fade = T0 > T.void ? clamp(1 - (T0 - T.void) / (T.reveal - T.void)) : 1;
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.fillStyle = `hsla(${s.hue}, 100%, 60%, ${0.28 * fade})`;
        ctx.fillRect(-s.w / 2, -s.h / 2, s.w, s.h);
        ctx.strokeStyle = `hsla(${s.hue + 40}, 100%, 78%, ${0.5 * fade})`;
        ctx.lineWidth = 1;
        ctx.strokeRect(-s.w / 2, -s.h / 2, s.w, s.h);
        ctx.restore();
      }

      // ---------- The seam / rift ----------
      const seamK = clamp((T0 - T.void) / (T.reveal - T.void));
      if (T0 >= T.void) {
        const open = ease(seamK);
        const halfH = h * 0.5;
        const gap = 2 + open * w * 0.16;
        const g = ctx.createLinearGradient(cx() - gap, 0, cx() + gap, 0);
        g.addColorStop(0, "rgba(255,255,255,0)");
        g.addColorStop(0.42, `rgba(220,190,255,${0.85 * open})`);
        g.addColorStop(0.5, `rgba(255,255,255,${open})`);
        g.addColorStop(0.58, `rgba(190,240,255,${0.85 * open})`);
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = g;
        ctx.fillRect(cx() - gap, 0, gap * 2, halfH * 2);
        shake = open * 6;

        if (T0 >= T.reveal) {
          // Rift rays spilling out of the seam.
          const revealK = clamp((T0 - T.reveal) / 2);
          const rays = 14;
          ctx.save();
          ctx.translate(cx(), cy());
          ctx.rotate(T0 * 0.09);
          for (let i = 0; i < rays; i++) {
            ctx.rotate((Math.PI * 2) / rays);
            const spread = h * (0.05 + 0.03 * Math.sin(T0 * 1.6 + i));
            const rg = ctx.createLinearGradient(0, 0, w * 0.7, 0);
            rg.addColorStop(0, `hsla(${(i * 37 + 280) % 360}, 100%, 72%, ${0.16 * revealK})`);
            rg.addColorStop(1, "hsla(0,0%,0%,0)");
            ctx.fillStyle = rg;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(w * 0.7, -spread);
            ctx.lineTo(w * 0.7, spread);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }
      }

      // ---------- Horizontal tear bands ----------
      if (T0 > T.tear && T0 < T.void + 0.4) {
        const bandK = clamp((T0 - T.tear) / (T.void - T.tear));
        const bands = 3 + Math.floor(bandK * 7);
        for (let i = 0; i < bands; i++) {
          const sy = Math.random() * h;
          const sh = 4 + Math.random() * 40;
          const off = (Math.random() - 0.5) * 200 * bandK;
          ctx.globalCompositeOperation = "source-over";
          ctx.drawImage(canvas, 0, sy * dpr, w * dpr, sh * dpr, off, sy, w, sh);
          ctx.globalCompositeOperation = "lighter";
          ctx.fillStyle = `hsla(${(i * 53 + 300) % 360}, 100%, 60%, ${0.1 * bandK})`;
          ctx.fillRect(off, sy, w, sh);
        }
      }

      // ---------- Reveal wash ----------
      if (T0 >= T.reveal) {
        const rk = clamp((T0 - T.reveal) / 1.4);
        const flash = (1 - rk) * 0.5;
        ctx.globalCompositeOperation = "source-over";
        ctx.fillStyle = `rgba(255,255,255,${flash})`;
        ctx.fillRect(0, 0, w, h);
        ctx.globalCompositeOperation = "lighter";
        // Slow drifting motes of rift light.
        for (let i = 0; i < 40; i++) {
          const a = (i / 40) * Math.PI * 2 + T0 * 0.25;
          const rad = (Math.min(w, h) * 0.42) * (0.7 + ((i * 37) % 60) / 100);
          const mx = cx() + Math.cos(a) * rad;
          const my = cy() + Math.sin(a) * rad * 0.55;
          ctx.fillStyle = `hsla(${(i * 47 + 290) % 360}, 100%, 74%, ${0.3 * rk})`;
          ctx.beginPath();
          ctx.arc(mx, my, 1 + (i % 4), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const el = shakeRef.current;
      if (el) {
        const amp = reduced ? shake * 0.15 : shake;
        el.style.transform = amp > 0.2 ? `translate(${(Math.random() - 0.5) * amp}px, ${(Math.random() - 0.5) * amp}px)` : "";
      }
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <div
      className="bx-root"
      role="dialog"
      aria-modal="true"
      aria-label={`Beyond power: ${power.name}`}
      onClick={() => canContinue && finish()}
    >
      <div ref={shakeRef} className="bx-stage">
        <canvas ref={canvasRef} className="bx-canvas" aria-hidden />
        <div className="bx-scanlines" aria-hidden />

        {stage === "unfold" && (
          <div className="bx-center">
            <p className="bx-intro">something is looking back</p>
          </div>
        )}

        {stage === "tear" && cycle && (
          <div className="bx-center">
            <p key={cycle.name} className={`bx-cycle ${CLIMB_CLASS[cycle.rarity] ?? ""}`}>
              <span className="bx-cycle-label">{RARITY_LABEL[cycle.rarity]}</span>
              <span className="bx-cycle-name">{cycle.name}</span>
            </p>
          </div>
        )}

        {stage === "void" && (
          <div className="bx-center">
            <p className="bx-scramble" data-text={scramble}>
              {scramble}
            </p>
          </div>
        )}

        {stage === "reveal" && (
          <div className="bx-center bx-reveal">
            <p className="bx-title" aria-label={TITLE}>
              {TITLE.split("").map((ch, i) => (
                <span key={i} style={{ animationDelay: `${0.15 + i * 0.06}s` }}>
                  {ch}
                </span>
              ))}
            </p>
            <h2 className="bx-name">{power.name}</h2>
            <p className="bx-desc">{power.description}</p>
            <p className="bx-odds">{odds}</p>
            {canContinue && <p className="bx-continue">Click anywhere to continue</p>}
          </div>
        )}
      </div>

      {!canContinue && (
        <button
          type="button"
          className="bx-skip"
          onClick={(e) => {
            e.stopPropagation();
            finish();
          }}
        >
          Skip ›
        </button>
      )}
    </div>
  );
}
