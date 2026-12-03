"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Superpower } from "@/lib/superpower";
import { NEW_TIER_TIMELINE as T, playNewTier } from "@/lib/sound";

type Tier = "unworldly" | "cataclysmic" | "cosmic" | "how";
type Stage = "omen" | "gather" | "breach" | "reveal";

const META: Record<Tier, { title: string; eyebrow: string; subtitle: string }> = {
  unworldly: {
    title: "UNWORLDLY",
    eyebrow: "GRAVITY FAILURE",
    subtitle: "Something past the edge of everything has noticed you",
  },
  cataclysmic: {
    title: "CATACLYSMIC",
    eyebrow: "WORLD-ENDING EVENT",
    subtitle: "The ground remembers how to break",
  },
  cosmic: {
    title: "COSMIC",
    eyebrow: "ASCENSION",
    subtitle: "You leave the sky behind",
  },
  how: {
    title: "HOW",
    eyebrow: "UNRECORDED EVENT",
    subtitle: "That should not have been possible",
  },
};

const GLYPHS = "█▓▒░#@%&$?!*<>/\\";

const ease = (k: number) => 1 - Math.pow(1 - k, 3);
const clamp = (v: number) => Math.min(1, Math.max(0, v));

interface Star {
  x: number;
  y: number;
  z: number;
  hue: number;
}
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  hue: number;
  size: number;
}

export function NewTierCutscene({
  power,
  odds,
  onDone,
}: {
  power: Superpower;
  odds: string;
  onDone: () => void;
}) {
  const tier: Tier =
    power.rarity === "cataclysmic" || power.rarity === "cosmic" || power.rarity === "how"
      ? power.rarity
      : "unworldly";
  const meta = META[tier];

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const shakeRef = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState<Stage>("omen");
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

  // Stage timeline + soundtrack, both driven by the shared timeline in lib/sound.
  useEffect(() => {
    stopSound.current = playNewTier(power.rarity);
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));

    at(T.gather * 1000, () => setStage("gather"));
    at(T.breach * 1000, () => setStage("breach"));
    at(T.reveal * 1000, () => setStage("reveal"));
    at(T.continue * 1000, () => setCanContinue(true));
    at(T.end * 1000, () => finish());

    const scrambleId = window.setInterval(() => {
      setScramble(
        Array.from(
          { length: meta.title.length },
          () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)] ?? "#",
        ).join(""),
      );
    }, 70);
    at(T.reveal * 1000, () => window.clearInterval(scrambleId));

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      window.clearInterval(scrambleId);
      stopSound.current();
    };
  }, [power.rarity, meta.title, finish]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") finish();
      if ((event.key === "Enter" || event.key === " ") && canContinue) finish();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [canContinue, finish]);

  // Canvas engine: one continuous scene per tier, from omen to detonation.
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let w = 0;
    let h = 0;
    let dpr = 1;
    let groundPts: [number, number][] = [];

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      groundPts = [];
      const base = h * 0.76;
      const step = Math.max(12, w / 46);
      for (let x = 0; x <= w + step; x += step) {
        const ridge = Math.sin(x * 0.008) * 26 + Math.sin(x * 0.021 + 2) * 12;
        groundPts.push([x, base + ridge]);
      }
    };
    resize();
    window.addEventListener("resize", resize);

    const stars: Star[] = Array.from({ length: 720 }, () => ({
      x: Math.random() * 2 - 1,
      y: Math.random() * 2 - 1,
      z: 0.05 + Math.random() * 0.95,
      hue: 250 + Math.random() * 80,
    }));
    const meteors: Particle[] = [];
    const shards: Particle[] = [];
    const motes: Particle[] = [];
    let burst = false;

    const start = performance.now();
    let last = start;
    let raf = 0;

    const frame = (now: number) => {
      const t = (now - start) / 1000;
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const cx = w / 2;
      const cy = h / 2;
      const R = Math.hypot(w, h) / 2;
      const scale = Math.min(w, h);
      let shake = 0;

      const gatherP = clamp((t - T.omen) / (T.gather - T.omen));
      const breachP = clamp((t - T.gather) / (T.breach - T.gather));
      const revealP = clamp((t - T.breach) / (T.reveal - T.breach));
      const afterP = clamp((t - T.reveal) / 3);

      const rays = (count: number, rot: number, len: number, alpha: number, hue: number) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        for (let i = 0; i < count; i++) {
          ctx.rotate((Math.PI * 2) / count);
          const spread = len * (0.045 + 0.03 * Math.sin(t * 2 + i * 1.7));
          const g = ctx.createLinearGradient(0, 0, len, 0);
          const col = `hsla(${(hue + i * 9 + t * 40) % 360}, 100%, 72%,`;
          g.addColorStop(0, `${col} ${alpha})`);
          g.addColorStop(1, `${col} 0)`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(len, -spread);
          ctx.lineTo(len, spread);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      };

      const shockwaves = (since: number, hue: number) => {
        [0, 0.16, 0.38, 0.72].forEach((delay, i) => {
          const age = since - delay;
          if (age <= 0 || age > 2) return;
          const k = age / 2;
          ctx.strokeStyle = `hsla(${(hue + i * 40 + t * 70) % 360}, 100%, ${i === 0 ? 100 : 76}%, ${1 - k})`;
          ctx.lineWidth = 30 * (1 - k) + 1;
          ctx.beginPath();
          ctx.arc(cx, cy, ease(k) * R * 1.35, 0, Math.PI * 2);
          ctx.stroke();
        });
      };

      const embers = (hue: number, rate: number) => {
        const spawn = Math.floor(rate * dt + Math.random());
        for (let i = 0; i < spawn; i++) {
          const life = 2.6 + Math.random() * 3.4;
          motes.push({
            x: Math.random() * w,
            y: h + 12,
            vx: 0,
            vy: -(34 + Math.random() * 120),
            life,
            max: life,
            hue: hue + Math.random() * 60,
            size: 0.8 + Math.random() * 2.6,
          });
        }
        for (let i = motes.length - 1; i >= 0; i--) {
          const m = motes[i];
          if (!m) continue;
          m.life -= dt;
          if (m.life <= 0) {
            motes.splice(i, 1);
            continue;
          }
          m.y += m.vy * dt;
          m.x += Math.sin(t * 1.4 + m.hue) * 20 * dt;
          ctx.fillStyle = `hsla(${(m.hue + t * 40) % 360}, 100%, 80%, ${Math.min(1, (m.life / m.max) * 2) * 0.85})`;
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
          ctx.fill();
        }
      };

      const starfield = (speed: number, alpha: number, hueShift: number) => {
        const spread = Math.min(w, h) * 0.55;
        for (const s of stars) {
          const pz = s.z;
          s.z -= speed * dt;
          if (s.z <= 0.02) {
            s.x = Math.random() * 2 - 1;
            s.y = Math.random() * 2 - 1;
            s.z = 1;
            s.hue = 250 + Math.random() * 80;
            continue;
          }
          const sx = cx + (s.x / s.z) * spread;
          const sy = cy + (s.y / s.z) * spread;
          const px = cx + (s.x / pz) * spread;
          const py = cy + (s.y / pz) * spread;
          ctx.strokeStyle = `hsla(${(s.hue + hueShift + t * 30) % 360}, 100%, ${74 + 18 * (1 - s.z)}%, ${Math.min(1, (1 - s.z) * 1.5) * alpha})`;
          ctx.lineWidth = (1 - s.z) * 2.6 + 0.4;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(sx, sy);
          ctx.stroke();
        }
      };

      // ---------- shared reveal stage ----------
      const revealScene = (hueA: number, hueB: number, motif: () => void) => {
        const since = t - T.reveal;
        ctx.globalCompositeOperation = "source-over";
        const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.25);
        bg.addColorStop(0, `hsl(${hueA}, 65%, 15%)`);
        bg.addColorStop(0.55, `hsl(${hueA}, 75%, 6%)`);
        bg.addColorStop(1, "hsl(240, 70%, 2%)");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        ctx.globalCompositeOperation = "lighter";
        motif();

        // nebula wash
        [hueA, hueB, hueA + 40].forEach((hue, i) => {
          const ang = t * 0.14 + (i * Math.PI * 2) / 3;
          const nx = cx + Math.cos(ang) * R * 0.3;
          const ny = cy + Math.sin(ang) * R * 0.18;
          const g = ctx.createRadialGradient(nx, ny, 0, nx, ny, R * 0.72);
          g.addColorStop(0, `hsla(${(hue + t * 16) % 360}, 100%, 58%, 0.2)`);
          g.addColorStop(1, "hsla(0,0%,0%,0)");
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);
        });

        rays(20, t * 0.2, R * 1.3, 0.2, hueA);
        rays(13, -t * 0.14, R * 1.12, 0.15, hueB);
        shockwaves(since, hueA);

        // halo behind the copy
        const haloR = scale * (0.44 + 0.03 * Math.sin(t * 2.2));
        const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, haloR);
        halo.addColorStop(0, "rgba(255,255,255,0.2)");
        halo.addColorStop(0.5, `hsla(${(hueA + t * 40) % 360}, 100%, 70%, 0.13)`);
        halo.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = halo;
        ctx.fillRect(0, 0, w, h);

        // detonation sparks
        if (!burst) {
          burst = true;
          for (let i = 0; i < 460; i++) {
            const ang = Math.random() * Math.PI * 2;
            const sp = 180 + Math.random() * 1400;
            const life = 1.2 + Math.random() * 2.4;
            shards.push({
              x: cx,
              y: cy,
              vx: Math.cos(ang) * sp,
              vy: Math.sin(ang) * sp,
              life,
              max: life,
              hue: hueA + Math.random() * 70,
              size: 1 + Math.random() * 3.4,
            });
          }
        }
        for (let i = shards.length - 1; i >= 0; i--) {
          const s = shards[i];
          if (!s) continue;
          s.life -= dt;
          if (s.life <= 0) {
            shards.splice(i, 1);
            continue;
          }
          const drag = 1 - 1.7 * dt;
          s.vx *= drag;
          s.vy = s.vy * drag + 42 * dt;
          const ox = s.x;
          const oy = s.y;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          ctx.strokeStyle = `hsla(${(s.hue + t * 90) % 360}, 100%, 74%, ${s.life / s.max})`;
          ctx.lineWidth = s.size;
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(s.x, s.y);
          ctx.stroke();
        }

        embers(hueA, 80);
        shake = since < 1.1 ? 24 * Math.pow(1 - since / 1.1, 2) : 0;
        ctx.globalCompositeOperation = "source-over";
      };

      if (t >= T.reveal) {
        // ---------- reveal ----------
        if (tier === "unworldly") {
          revealScene(272, 200, () => {
            const size = scale * (0.2 + 0.02 * Math.sin(t * 1.4));
            const g = ctx.createRadialGradient(cx, cy, size * 0.3, cx, cy, size * 2.2);
            g.addColorStop(0, "hsla(275, 100%, 72%, 0.4)");
            g.addColorStop(1, "hsla(0,0%,0%,0)");
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(cx, cy, size * 2.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(cx, cy, size * 0.46, 0, Math.PI * 2);
            ctx.fillStyle = "#000";
            ctx.fill();
            ctx.strokeStyle = "hsla(288, 100%, 88%, 0.9)";
            ctx.lineWidth = size * 0.04;
            ctx.beginPath();
            ctx.arc(cx, cy, size * 0.5, 0, Math.PI * 2);
            ctx.stroke();
            for (let i = 0; i < 5; i++) {
              const rr = size * (0.62 + i * 0.14);
              ctx.beginPath();
              ctx.ellipse(cx, cy, rr, rr * 0.26, -0.2, 0, Math.PI * 2);
              ctx.strokeStyle = `hsla(${(268 + i * 16 + t * 60) % 360}, 100%, 76%, ${0.5 - i * 0.08})`;
              ctx.lineWidth = size * 0.035;
              ctx.stroke();
            }
          });
        } else if (tier === "cataclysmic") {
          revealScene(14, 40, () => {
            const base = h * 0.78;
            ctx.beginPath();
            ctx.moveTo(0, h);
            for (const [x, y] of groundPts) ctx.lineTo(x, y + (base - base));
            ctx.lineTo(w, h);
            ctx.closePath();
            const gg = ctx.createLinearGradient(0, base - 40, 0, h);
            gg.addColorStop(0, "hsla(22, 100%, 55%, 0.35)");
            gg.addColorStop(1, "hsla(10, 90%, 6%, 1)");
            ctx.fillStyle = gg;
            ctx.fill();
            for (let i = 0; i < 10; i++) {
              const bx = (i / 9) * w;
              ctx.beginPath();
              ctx.moveTo(bx, base + 6);
              ctx.lineTo(bx + Math.sin(i * 3.1 + t) * 46, base + 70 + (i % 3) * 40);
              ctx.strokeStyle = `hsla(${16 + i * 5}, 100%, 62%, 0.55)`;
              ctx.lineWidth = 2 + (i % 3);
              ctx.stroke();
            }
            const hg = ctx.createRadialGradient(cx, base, 0, cx, base, w * 0.75);
            hg.addColorStop(0, "hsla(28, 100%, 62%, 0.35)");
            hg.addColorStop(1, "hsla(0,0%,0%,0)");
            ctx.fillStyle = hg;
            ctx.fillRect(0, 0, w, h);
          });
        } else if (tier === "cosmic") {
          revealScene(205, 260, () => {
            const galaxyR = scale * 0.62;
            for (let arm = 0; arm < 4; arm++) {
              for (let i = 0; i < 130; i++) {
                const k = i / 130;
                const ang = (arm * Math.PI) / 2 + k * 4.2 + t * 0.22;
                const rr = k * galaxyR;
                const x = cx + Math.cos(ang) * rr * 1.35;
                const y = cy + Math.sin(ang) * rr * 0.42;
                ctx.fillStyle = `hsla(${(196 + k * 110 + t * 30) % 360}, 100%, ${72 + 16 * (1 - k)}%, ${(1 - k) * 0.75})`;
                ctx.beginPath();
                ctx.arc(x, y, 0.7 + (1 - k) * 2.2, 0, Math.PI * 2);
                ctx.fill();
              }
            }
            const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, galaxyR * 0.3);
            core.addColorStop(0, "rgba(255,255,255,0.95)");
            core.addColorStop(0.4, "hsla(205, 100%, 78%, 0.5)");
            core.addColorStop(1, "hsla(0,0%,0%,0)");
            ctx.fillStyle = core;
            ctx.fillRect(0, 0, w, h);
            for (let i = 0; i < 3; i++) {
              ctx.beginPath();
              ctx.ellipse(cx, cy, galaxyR * (0.7 + i * 0.18), galaxyR * (0.2 + i * 0.05), -0.3 + i * 0.12, 0, Math.PI * 2);
              ctx.strokeStyle = `hsla(${200 + i * 26}, 100%, 82%, ${0.32 - i * 0.07})`;
              ctx.lineWidth = 1.6;
              ctx.stroke();
            }
          });
        } else {
          revealScene(300, 190, () => {
            const size = scale * 0.52;
            ctx.font = `900 ${size}px system-ui, sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            const pulse = 0.85 + 0.15 * Math.sin(t * 3.4);
            ctx.shadowColor = "hsla(305, 100%, 70%, 0.95)";
            ctx.shadowBlur = size * 0.35 * pulse;
            ctx.fillStyle = `rgba(255,255,255,${0.9 * pulse})`;
            ctx.fillText("?", cx, cy);
            ctx.shadowBlur = 0;
            for (let i = 0; i < 28; i++) {
              const ang = (i / 28) * Math.PI * 2 + t * 0.5;
              const rr = scale * (0.34 + 0.03 * Math.sin(t * 2 + i));
              ctx.fillStyle = `hsla(${(300 + i * 6) % 360}, 100%, 78%, 0.7)`;
              ctx.beginPath();
              ctx.arc(cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr * 0.55, 1.6, 0, Math.PI * 2);
              ctx.fill();
            }
          });
        }
      } else if (tier === "unworldly") {
        // ---------- black hole ----------
        ctx.globalCompositeOperation = "source-over";
        ctx.fillStyle = "rgba(4,2,12,0.42)";
        ctx.fillRect(0, 0, w, h);
        ctx.globalCompositeOperation = "lighter";
        starfield(0.06 + gatherP * 0.4 + breachP * 4.4, 1, 0);

        const size = scale * (0.09 + ease(gatherP) * 0.2 + breachP * 0.24);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-0.2 + Math.sin(t * 0.25) * 0.05);

        const glow = ctx.createRadialGradient(0, 0, size * 0.25, 0, 0, size * 2);
        glow.addColorStop(0, `hsla(275, 100%, 72%, ${0.5 * (0.3 + gatherP)})`);
        glow.addColorStop(0.5, `hsla(258, 100%, 56%, ${0.2 * (0.3 + gatherP)})`);
        glow.addColorStop(1, "hsla(0,0%,0%,0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, size * 2, 0, Math.PI * 2);
        ctx.fill();

        for (let i = 0; i < 7; i++) {
          const k = i / 6;
          const rr = size * (0.5 + k * 0.62);
          ctx.beginPath();
          ctx.ellipse(0, 0, rr, rr * 0.26, 0, 0, Math.PI * 2);
          ctx.strokeStyle = `hsla(${(272 + k * 90 + t * 70) % 360}, 100%, ${64 + 18 * Math.sin(t * 2 + i)}%, ${(0.45 - k * 0.36) * (0.4 + gatherP)})`;
          ctx.lineWidth = size * (0.07 - k * 0.008);
          ctx.stroke();
        }
        ctx.restore();

        ctx.globalCompositeOperation = "source-over";
        ctx.beginPath();
        ctx.arc(cx, cy, size * 0.44, 0, Math.PI * 2);
        ctx.fillStyle = "#000";
        ctx.fill();

        ctx.globalCompositeOperation = "lighter";
        ctx.beginPath();
        ctx.arc(cx, cy, size * 0.48, 0, Math.PI * 2);
        ctx.strokeStyle = `hsla(290, 100%, 88%, ${0.55 + breachP * 0.45})`;
        ctx.lineWidth = size * 0.035;
        ctx.stroke();

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(-0.2 + Math.sin(t * 0.25) * 0.05);
        for (let i = 0; i < 4; i++) {
          const rr = size * (0.6 + i * 0.14);
          ctx.beginPath();
          ctx.ellipse(0, 0, rr, rr * 0.26, 0, 0.2, Math.PI - 0.2);
          ctx.strokeStyle = `hsla(${(286 + i * 30 + t * 90) % 360}, 100%, 80%, ${0.7 - i * 0.15})`;
          ctx.lineWidth = size * 0.05;
          ctx.stroke();
        }
        ctx.restore();

        shake = breachP * 12;
        if (revealP > 0.72) {
          const f = (revealP - 0.72) / 0.28;
          ctx.globalCompositeOperation = "lighter";
          ctx.fillStyle = `rgba(255,255,255,${f * f})`;
          ctx.fillRect(0, 0, w, h);
          shake = 26 * f;
        }
      } else if (tier === "cataclysmic") {
        // ---------- world ending ----------
        const base = h * 0.76;
        ctx.globalCompositeOperation = "source-over";
        const sky = ctx.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, `hsl(${6 + gatherP * 8}, 72%, ${3 + gatherP * 5}%)`);
        sky.addColorStop(0.62, `hsl(${16 + breachP * 10}, 88%, ${5 + breachP * 12}%)`);
        sky.addColorStop(1, "hsl(0, 92%, 3%)");
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h);

        const hg = ctx.createRadialGradient(cx, base, 0, cx, base, w * 0.8);
        hg.addColorStop(0, `hsla(${22 + breachP * 16}, 100%, 60%, ${0.1 + breachP * 0.45})`);
        hg.addColorStop(1, "hsla(0,0%,0%,0)");
        ctx.fillStyle = hg;
        ctx.fillRect(0, 0, w, h);

        // ground
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (const [x, y] of groundPts) ctx.lineTo(x, y);
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fillStyle = `hsl(${8 + breachP * 8}, 62%, ${4 + breachP * 5}%)`;
        ctx.fill();

        ctx.globalCompositeOperation = "lighter";
        for (let i = 0; i < 11; i++) {
          const bx = (i / 10) * w;
          const len = (60 + 120 * Math.abs(Math.sin(i * 2.3))) * (0.35 + gatherP);
          ctx.beginPath();
          ctx.moveTo(bx, base + 4);
          ctx.lineTo(bx + Math.sin(i * 3.1 + t * 1.5) * 42, base + len);
          ctx.strokeStyle = `hsla(${18 + i * 4}, 100%, 62%, ${0.12 + gatherP * 0.5})`;
          ctx.lineWidth = 1.4 + gatherP * 3;
          ctx.stroke();
        }

        // meteors
        const rate = 1 + gatherP * 34 + breachP * 80;
        if (Math.random() < rate * dt) {
          meteors.push({
            x: Math.random() * w * 1.3 - w * 0.15,
            y: -50,
            vx: (cx - Math.random() * w) * 0.14,
            vy: 260 + Math.random() * 560,
            life: 3,
            max: 3,
            hue: 18 + Math.random() * 26,
            size: 1.2 + Math.random() * 2.6,
          });
        }
        for (let i = meteors.length - 1; i >= 0; i--) {
          const m = meteors[i];
          if (!m) continue;
          m.life -= dt;
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          if (m.life <= 0 || m.y > h) {
            meteors.splice(i, 1);
            continue;
          }
          const len = m.vy * 0.09;
          const g = ctx.createLinearGradient(m.x, m.y, m.x - m.vx * 0.08, m.y - len);
          g.addColorStop(0, `hsla(${m.hue + 20}, 100%, 78%, 0.95)`);
          g.addColorStop(1, `hsla(${m.hue}, 100%, 55%, 0)`);
          ctx.strokeStyle = g;
          ctx.lineWidth = m.size;
          ctx.beginPath();
          ctx.moveTo(m.x, m.y);
          ctx.lineTo(m.x - m.vx * 0.08, m.y - len);
          ctx.stroke();
        }

        shake = gatherP * 5 + breachP * 12;
        if (revealP > 0.7) {
          const f = (revealP - 0.7) / 0.3;
          ctx.globalCompositeOperation = "lighter";
          ctx.fillStyle = `rgba(255,220,180,${f * f})`;
          ctx.fillRect(0, 0, w, h);
          shake = 30 * f;
        }
      } else if (tier === "cosmic") {
        // ---------- ascension ----------
        ctx.globalCompositeOperation = "source-over";
        const rise = ease(clamp(t / T.reveal));
        const sky = ctx.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, `hsl(${222 - rise * 12}, 85%, ${4 + rise * 6}%)`);
        sky.addColorStop(0.55, `hsl(${210 - rise * 18}, 80%, ${8 + rise * 10}%)`);
        sky.addColorStop(1, `hsl(${200 + rise * 20}, 75%, ${16 + rise * 8}%)`);
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h);

        ctx.globalCompositeOperation = "lighter";
        starfield(0.05 + rise * 1.6, 0.25 + rise * 0.75, 20);

        // planet horizon falling away
        const horizonY = h * (0.72 + rise * 0.75);
        const pr = w * 1.4;
        const pg = ctx.createRadialGradient(cx, horizonY - pr * 0.02, pr * 0.1, cx, horizonY, pr);
        pg.addColorStop(0, "hsla(198, 100%, 72%, 0.5)");
        pg.addColorStop(0.06, "hsla(205, 95%, 45%, 0.35)");
        pg.addColorStop(0.4, "hsla(215, 90%, 12%, 0.9)");
        pg.addColorStop(1, "hsla(230, 90%, 3%, 1)");
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(cx, horizonY, pr, Math.PI, Math.PI * 2);
        ctx.fill();

        // cloud layers rushing past
        for (let layer = 0; layer < 3; layer++) {
          const speed = 120 + layer * 180;
          const yy = ((t * speed) % (h * 1.4)) - h * 0.2;
          for (let i = 0; i < 5; i++) {
            const cxp = ((i * w) / 5 + Math.sin(i * 2.7 + layer) * 90 + t * 40) % (w + 240) - 120;
            const cw = w * (0.18 + 0.06 * layer);
            const g = ctx.createRadialGradient(cxp, yy, 0, cxp, yy, cw);
            g.addColorStop(0, `hsla(200, 90%, 82%, ${0.06 + layer * 0.03})`);
            g.addColorStop(1, "hsla(0,0%,0%,0)");
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.ellipse(cxp, yy, cw, cw * 0.34, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // speed lines on breach
        if (breachP > 0) {
          for (let i = 0; i < 60; i++) {
            const ang = Math.random() * Math.PI * 2;
            const rr = Math.random() * R;
            ctx.strokeStyle = `hsla(200, 100%, 85%, ${breachP * 0.35 * (1 - rr / R)})`;
            ctx.lineWidth = 1 + Math.random() * 2;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr);
            ctx.lineTo(cx + Math.cos(ang) * (rr + 60 * breachP), cy + Math.sin(ang) * (rr + 60 * breachP));
            ctx.stroke();
          }
        }

        shake = breachP * 9;
        if (revealP > 0.74) {
          const f = (revealP - 0.74) / 0.26;
          ctx.globalCompositeOperation = "lighter";
          ctx.fillStyle = `rgba(200,240,255,${f * f})`;
          ctx.fillRect(0, 0, w, h);
          shake = 20 * f;
        }
      } else {
        // ---------- how ----------
        ctx.globalCompositeOperation = "source-over";
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, w, h);

        // scanlines
        for (let y = 0; y < h; y += 4) {
          ctx.fillStyle = `rgba(255,255,255,${0.015 + Math.random() * 0.02})`;
          ctx.fillRect(0, y, w, 1);
        }

        // corruption bars
        const intensity = 0.2 + gatherP * 0.5 + breachP * 0.3;
        if (Math.random() < intensity) {
          const gy = Math.random() * h;
          const gh = 4 + Math.random() * 80;
          ctx.fillStyle = `hsla(${300 + Math.random() * 60}, 100%, ${48 + Math.random() * 34}%, ${0.1 + intensity * 0.28})`;
          ctx.fillRect(0, gy, w, gh);
        }
        for (let i = 0; i < 3; i++) {
          if (Math.random() > 0.4 + breachP * 0.4) continue;
          const gy = Math.random() * h;
          const gh = 2 + Math.random() * 18;
          const off = (Math.random() - 0.5) * 90 * (0.3 + breachP);
          ctx.globalCompositeOperation = "lighter";
          ctx.fillStyle = `hsla(${i === 0 ? 0 : i === 1 ? 150 : 300}, 100%, 60%, ${0.12 + breachP * 0.25})`;
          ctx.fillRect(off, gy, w, gh);
          ctx.globalCompositeOperation = "source-over";
        }

        // the sigil intrudes as reality fails
        if (breachP > 0.15) {
          const k = clamp((breachP - 0.15) / 0.85);
          const size = scale * (0.18 + k * 0.34);
          ctx.globalCompositeOperation = "lighter";
          ctx.font = `900 ${size}px system-ui, sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.shadowColor = "hsla(305, 100%, 70%, 0.9)";
          ctx.shadowBlur = size * 0.3;
          ctx.fillStyle = `rgba(255,255,255,${0.25 + k * 0.6})`;
          ctx.fillText("?", cx, cy);
          ctx.shadowBlur = 0;
          ctx.globalCompositeOperation = "source-over";
        }

        shake = gatherP * 3 + breachP * 10;
        if (revealP > 0.8) {
          const f = (revealP - 0.8) / 0.2;
          ctx.globalCompositeOperation = "lighter";
          ctx.fillStyle = `rgba(255,255,255,${f})`;
          ctx.fillRect(0, 0, w, h);
          shake = 34 * f;
        }
      }

      // keep the reveal sparkle alive
      if (t >= T.reveal && afterP > 0) {
        ctx.globalCompositeOperation = "lighter";
        const ringR = scale * 0.3;
        for (let i = 0; i < 26; i++) {
          const ang = (i / 26) * Math.PI * 2 + t * 0.7;
          ctx.fillStyle = `hsla(${(270 + i * 11 + t * 50) % 360}, 100%, 78%, 0.55)`;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(ang) * ringR * 1.5, cy + Math.sin(ang) * ringR * 0.6, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.globalCompositeOperation = "source-over";
      const el = shakeRef.current;
      if (el) {
        const amp = reduced ? shake * 0.12 : shake;
        el.style.transform =
          amp > 0.2
            ? `translate(${(Math.random() - 0.5) * amp}px, ${(Math.random() - 0.5) * amp}px)`
            : "";
      }
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [tier]);

  return (
    <section
      className={`ntc-root ntc-${tier}`}
      role="dialog"
      aria-modal="true"
      aria-label={`${meta.title} rarity cutscene`}
      onClick={() => canContinue && finish()}
    >
      <div ref={shakeRef} className="ntc-stage">
        <canvas ref={canvasRef} className="ntc-canvas" aria-hidden />
        <div className="ntc-vignette" aria-hidden />
        {stage === "reveal" && <div className="ntc-flash" aria-hidden />}
      </div>

      <div className="ntc-copy">
        <p className="ntc-eyebrow">{meta.eyebrow}</p>

        {stage === "reveal" ? (
          <h2 className="ntc-title" aria-label={meta.title}>
            {meta.title.split("").map((ch, i) => (
              <span key={i} style={{ animationDelay: `${0.05 + i * 0.07}s` }}>
                {ch}
              </span>
            ))}
          </h2>
        ) : (
          <p className="ntc-scramble" aria-hidden>
            {scramble}
          </p>
        )}

        <p className="ntc-subtitle">{meta.subtitle}</p>

        <div className={`ntc-reveal ${stage === "reveal" ? "ntc-reveal-visible" : ""}`}>
          <p className="ntc-power-name">{power.name}</p>
          <p className="ntc-power-description">{power.description}</p>
          <p className="ntc-odds">{odds}</p>
        </div>
      </div>

      <button
        type="button"
        className="ntc-skip"
        onClick={(event) => {
          event.stopPropagation();
          finish();
        }}
      >
        Skip ✕
      </button>

      {canContinue && (
        <button
          type="button"
          className="ntc-continue"
          onClick={(event) => {
            event.stopPropagation();
            finish();
          }}
        >
          Continue ↗
        </button>
      )}
    </section>
  );
}
