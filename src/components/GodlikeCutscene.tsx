"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RARITY_LABEL, type Rarity, type Superpower } from "@/lib/superpower";
import { MODE_LISTS, type Mode } from "@/lib/collection";
import { playGodlike, playTick, GODLIKE_TIMELINE as T } from "@/lib/sound";

type Stage = "silence" | "dawn" | "bloom" | "nova" | "reveal";

const CLIMB: Rarity[] = ["common", "rare", "legendary", "mythic", "secret", "transcendent", "beyond", "godlike"];
const CLIMB_CLASS: Record<string, string> = {
  common: "gl-cycle-common",
  rare: "gl-cycle-rare",
  legendary: "gl-cycle-legendary",
  mythic: "gl-cycle-mythic",
  secret: "gl-cycle-secret",
  transcendent: "gl-cycle-transcendent",
  beyond: "gl-cycle-beyond",
  godlike: "gl-cycle-godlike",
};
const TITLE = "GODLIKE";

const ease = (k: number) => 1 - Math.pow(1 - k, 3);
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  max: number;
  hue: number;
}
interface Ray {
  angle: number;
  speed: number;
  width: number;
  hue: number;
}
interface Halo {
  a: number;
  r: number;
  size: number;
  hue: number;
}

/* ------------------------------------------------------------------ *
 * Cloud sprites
 * ------------------------------------------------------------------ */

interface Puff {
  x: number;
  y: number;
  r: number;
}

/** Small deterministic PRNG so the sky is the same every time. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Builds the soft alpha mask of one cumulus cloud. */
function makeCloudMask(w: number, h: number, rnd: () => number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  if (!g) return c;

  const baseY = h * 0.74;
  const count = 10 + Math.floor(rnd() * 6);
  const puffs: Puff[] = [];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const bump = Math.sin(t * Math.PI);
    const x = w * (0.1 + t * 0.8) + (rnd() - 0.5) * w * 0.07;
    const y = baseY - bump * h * 0.36 + (rnd() - 0.5) * h * 0.09;
    const r = h * (0.17 + bump * 0.27) * (0.72 + rnd() * 0.55);
    puffs.push({ x, y, r });
  }

  for (const p of puffs) {
    const grad = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
    grad.addColorStop(0, "rgba(255,255,255,0.95)");
    grad.addColorStop(0.38, "rgba(255,255,255,0.66)");
    grad.addColorStop(0.72, "rgba(255,255,255,0.24)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(p.x, p.y, p.r, p.r * 0.7, 0, 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

/** Recolours a white alpha mask with a vertical gradient. */
function tintMask(mask: HTMLCanvasElement, top: string, bottom: string): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = mask.width;
  c.height = mask.height;
  const g = c.getContext("2d");
  if (!g) return c;
  g.drawImage(mask, 0, 0);
  g.globalCompositeOperation = "source-atop";
  const grad = g.createLinearGradient(0, 0, 0, mask.height);
  grad.addColorStop(0, top);
  grad.addColorStop(1, bottom);
  g.fillStyle = grad;
  g.fillRect(0, 0, mask.width, mask.height);
  g.globalCompositeOperation = "source-over";
  return c;
}

interface CloudSprite {
  w: number;
  h: number;
  dark: HTMLCanvasElement;
  gold: HTMLCanvasElement;
  hot: HTMLCanvasElement;
}

interface Cloud {
  sprite: number;
  x: number;
  y: number;
  scale: number;
  speed: number;
  alpha: number;
  /** How close this cloud sits to the sun, 0 = far, 1 = directly lit. */
  heat: number;
}

/* ------------------------------------------------------------------ *
 * Sky keyframes: night → dawn → blazing golden hour
 * ------------------------------------------------------------------ */

type Rgb = [number, number, number];

const SKY_KEYS: { at: number; top: Rgb; mid: Rgb; low: Rgb; horizon: Rgb; ground: Rgb }[] = [
  {
    at: 0,
    top: [3, 5, 16],
    mid: [8, 13, 34],
    low: [18, 25, 58],
    horizon: [34, 40, 80],
    ground: [6, 8, 20],
  },
  {
    at: 0.5,
    top: [16, 27, 68],
    mid: [62, 56, 104],
    low: [176, 92, 84],
    horizon: [238, 146, 84],
    ground: [22, 16, 28],
  },
  {
    at: 1,
    top: [46, 84, 158],
    mid: [166, 152, 124],
    low: [252, 202, 112],
    horizon: [255, 240, 190],
    ground: [58, 38, 24],
  },
];

function lerpRgb(a: Rgb, b: Rgb, t: number): Rgb {
  return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
}

function skyAt(k: number) {
  const t = clamp(k);
  let lo = SKY_KEYS[0]!;
  let hi = SKY_KEYS[SKY_KEYS.length - 1]!;
  for (let i = 0; i < SKY_KEYS.length - 1; i++) {
    const a = SKY_KEYS[i]!;
    const b = SKY_KEYS[i + 1]!;
    if (t >= a.at && t <= b.at) {
      lo = a;
      hi = b;
      break;
    }
  }
  const span = hi.at - lo.at || 1;
  const f = clamp((t - lo.at) / span);
  return {
    top: lerpRgb(lo.top, hi.top, f),
    mid: lerpRgb(lo.mid, hi.mid, f),
    low: lerpRgb(lo.low, hi.low, f),
    horizon: lerpRgb(lo.horizon, hi.horizon, f),
    ground: lerpRgb(lo.ground, hi.ground, f),
  };
}

const rgb = (c: Rgb, a = 1) => `rgba(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])}, ${a})`;

/**
 * The Godlike cutscene. Night falls silent, a sky full of clouds catches the
 * first light of a golden dawn, the sun climbs and detonates, and the power is
 * written in light while the clouds keep drifting overhead.
 */
export function GodlikeCutscene({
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
  const glowRef = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState<Stage>("silence");
  const [cycle, setCycle] = useState<{ name: string; rarity: Rarity } | null>(null);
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
    stopSound.current = playGodlike();
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
    at(T.hum * 1000, () => setStage("dawn"));
    at(T.bloom * 1000, () => setStage("bloom"));
    at(T.nova * 1000, () => setStage("nova"));
    at(T.reveal * 1000, () => setStage("reveal"));
    at(T.continue * 1000, () => setCanContinue(true));
    at(T.end * 1000, finish);

    // Names rise through every rarity as the light gathers.
    const list = MODE_LISTS[mode].list;
    const climbMs = (T.nova - T.hum) * 1000;
    let elapsed = 0;
    let delay = 260;
    while (elapsed + delay < climbMs) {
      elapsed += delay;
      const progress = elapsed / climbMs;
      const rarity = CLIMB[Math.min(CLIMB.length - 1, Math.floor(progress * CLIMB.length))] ?? "common";
      const pool = list[rarity] ?? list.common ?? [];
      const entry = pool[Math.floor(Math.random() * pool.length)];
      at(T.hum * 1000 + elapsed, () => {
        setCycle({ name: entry?.[0] ?? "???", rarity });
        playTick(1 - progress);
      });
      delay = Math.max(55, delay * 0.92);
    }

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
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

  // Canvas: night sky → dawn → rising sun → nova → eternal golden hour.
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    let dpr = 1;
    const motes: Mote[] = [];
    const rays: Ray[] = [];
    const halos: Halo[] = [];
    const stars: { x: number; y: number; r: number; p: number }[] = [];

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

    // ---------- Cloud sprites ----------
    const SPRITE_W = 360;
    const SPRITE_H = 190;
    const sprites: CloudSprite[] = [];
    for (let i = 0; i < 6; i++) {
      const rnd = mulberry32(1337 + i * 7919);
      const mask = makeCloudMask(SPRITE_W, SPRITE_H, rnd);
      sprites.push({
        w: SPRITE_W,
        h: SPRITE_H,
        dark: tintMask(mask, "rgba(46,58,104,0.96)", "rgba(14,18,40,0.98)"),
        gold: tintMask(mask, "rgba(255,220,150,0.95)", "rgba(206,120,52,0.96)"),
        hot: tintMask(mask, "rgba(255,250,226,1)", "rgba(255,196,92,1)"),
      });
    }

    // ---------- Cloud field (three parallax layers) ----------
    const clouds: Cloud[] = [];
    const cloudRnd = mulberry32(90210);
    const layerSpec = [
      { count: 11, scale: [0.38, 0.66] as const, y: [0.06, 0.32] as const, speed: [3, 7] as const, alpha: [0.5, 0.75] as const },
      { count: 9, scale: [0.65, 1.05] as const, y: [0.12, 0.44] as const, speed: [9, 16] as const, alpha: [0.68, 0.9] as const },
      { count: 7, scale: [1.1, 1.8] as const, y: [0.2, 0.58] as const, speed: [20, 34] as const, alpha: [0.78, 1] as const },
    ];
    for (const layer of layerSpec) {
      for (let i = 0; i < layer.count; i++) {
        clouds.push({
          sprite: Math.floor(cloudRnd() * sprites.length),
          x: cloudRnd(),
          y: mix(layer.y[0], layer.y[1], cloudRnd()),
          scale: mix(layer.scale[0], layer.scale[1], cloudRnd()),
          speed: mix(layer.speed[0], layer.speed[1], cloudRnd()),
          alpha: mix(layer.alpha[0], layer.alpha[1], cloudRnd()),
          heat: cloudRnd(),
        });
      }
    }

    // ---------- Stars ----------
    const starRnd = mulberry32(4242);
    for (let i = 0; i < 220; i++) {
      stars.push({
        x: starRnd(),
        y: starRnd() * 0.72,
        r: 0.4 + starRnd() * 1.5,
        p: starRnd() * Math.PI * 2,
      });
    }

    // ---------- God rays fanning out of the sun ----------
    for (let i = 0; i < 11; i++) {
      rays.push({
        angle: -Math.PI / 2 + (i - 5) * 0.3,
        speed: 0.03 + Math.random() * 0.07,
        width: 0.05 + Math.random() * 0.13,
        hue: 38 + Math.random() * 22,
      });
    }
    // Halo rings behind the name.
    for (let i = 0; i < 6; i++) {
      halos.push({
        a: Math.random() * Math.PI * 2,
        r: 0.18 + Math.random() * 0.36,
        size: 1.6 + Math.random() * 3.4,
        hue: 44 + Math.random() * 28,
      });
    }

    const startTime = performance.now();
    let last = startTime;
    let raf = 0;
    let novaFired = false;

    const frame = (now: number) => {
      const t = (now - startTime) / 1000;
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const cx = w / 2;
      const R = Math.hypot(w, h) / 2;

      // ---------- Phase weights ----------
      const skyK = ease(clamp((t - T.hum * 0.45) / (T.nova - T.hum * 0.45)));
      const dawn = clamp((t - T.hum) / (T.bloom - T.hum));
      const blaze = clamp((t - T.bloom) / (T.nova - T.bloom));
      const golden = clamp((t - T.nova) / (T.reveal - T.nova));
      const lit = clamp(blaze * 1.15 + golden * 0.4);

      // ---------- Sky ----------
      const pal = skyAt(skyK);
      const horizonY = h * 0.72;
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, rgb(pal.top));
      sky.addColorStop(0.34, rgb(pal.mid));
      sky.addColorStop(0.58, rgb(pal.low));
      sky.addColorStop(0.72, rgb(pal.horizon));
      sky.addColorStop(1, rgb(pal.ground));
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // ---------- Stars (fade as the sky warms) ----------
      const starAlpha = clamp(1 - skyK * 1.5);
      if (starAlpha > 0.01) {
        ctx.globalCompositeOperation = "lighter";
        for (const s of stars) {
          const tw = 0.45 + 0.55 * Math.sin(t * 1.7 + s.p);
          ctx.fillStyle = `rgba(226, 236, 255, ${starAlpha * tw * 0.9})`;
          ctx.beginPath();
          ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // ---------- The sun climbing out of the horizon ----------
      const rise = ease(clamp((t - T.hum * 0.4) / (T.nova - T.hum * 0.4)));
      const sunX = cx + Math.sin(t * 0.08) * w * 0.012;
      const sunY = mix(h * 0.94, h * 0.29, rise);
      const sunR = R * (0.055 + rise * 0.055);

      ctx.globalCompositeOperation = "lighter";
      const glowR = sunR * (3.2 + blaze * 1.8);
      const sg = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, glowR);
      sg.addColorStop(0, `rgba(255,248,220,${0.2 + blaze * 0.2})`);
      sg.addColorStop(0.16, `rgba(255,214,130,${0.12 + blaze * 0.14})`);
      sg.addColorStop(0.5, `rgba(255,164,74,${0.05 + blaze * 0.09})`);
      sg.addColorStop(1, "rgba(255,120,40,0)");
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, w, h);

      // The disc itself.
      const disc = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, sunR);
      disc.addColorStop(0, "rgba(255,255,250,1)");
      disc.addColorStop(0.62, `rgba(255,${Math.round(232 - blaze * 26)},${Math.round(160 - blaze * 60)},0.98)`);
      disc.addColorStop(1, "rgba(255,170,60,0)");
      ctx.fillStyle = disc;
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      ctx.fill();

      // ---------- Clouds ----------
      const drawCloud = (c: Cloud, layerDark: number) => {
        const sprite = sprites[c.sprite];
        if (!sprite) return;
        const dw = sprite.w * c.scale;
        const dh = sprite.h * c.scale;
        const drift = (c.x * w * 1.6 + t * c.speed) % (w + dw * 2);
        const x = drift - dw;
        const y = c.y * h * 0.92 - dh * 0.35;
        const heat = clamp(lit * (0.55 + c.heat * 0.75));
        const alpha = c.alpha;

        // Body: cold and dark, warming toward gold.
        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = alpha * (1 - heat * 0.88) * (0.85 + layerDark * 0.15);
        ctx.drawImage(sprite.dark, x, y, dw, dh);

        // Golden body.
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = alpha * heat * 0.5;
        ctx.drawImage(sprite.gold, x, y, dw, dh);

        // Blazing rim, nudged toward the sun so the light wraps the edge.
        ctx.globalAlpha = alpha * clamp(heat * 1.25 - 0.35) * 0.45;
        const offX = (sunX - (x + dw / 2)) * 0.035;
        const offY = (sunY - (y + dh / 2)) * 0.035;
        ctx.drawImage(sprite.hot, x + offX, y + offY, dw, dh);

        ctx.globalAlpha = 1;
      };

      // Far clouds sit behind the god rays.
      for (const c of clouds) if (c.scale < 0.75) drawCloud(c, 0.2);
      for (const c of clouds) if (c.scale >= 0.75 && c.scale < 1.2) drawCloud(c, 0.5);

      // ---------- Crepuscular god rays ----------
      if (t >= T.hum * 0.5) {
        ctx.globalCompositeOperation = "lighter";
        ctx.save();
        ctx.translate(sunX, sunY);
        const rayIn = ease(dawn);
        for (const r of rays) {
          const ang = r.angle + Math.sin(t * r.speed * 6) * 0.09;
          const len = R * (1.1 + blaze * 1.5);
          const rg = ctx.createLinearGradient(0, 0, len, 0);
          const a = (0.06 + blaze * 0.16) * rayIn;
          rg.addColorStop(0, `hsla(${r.hue}, 100%, 84%, ${a})`);
          rg.addColorStop(0.35, `hsla(${r.hue + 6}, 100%, 74%, ${a * 0.42})`);
          rg.addColorStop(1, "hsla(0,0%,0%,0)");
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.rotate(ang);
          ctx.lineTo(len, -len * r.width);
          ctx.lineTo(len, len * r.width);
          ctx.closePath();
          ctx.fill();
          ctx.rotate(-ang);
        }
        ctx.restore();
      }

      // Near clouds drift in front of the light.
      for (const c of clouds) if (c.scale >= 1.2) drawCloud(c, 0.8);

      // ---------- Warm haze along the horizon ----------
      ctx.globalCompositeOperation = "lighter";
      const haze = ctx.createLinearGradient(0, horizonY - h * 0.14, 0, horizonY + h * 0.12);
      haze.addColorStop(0, "rgba(255,170,90,0)");
      haze.addColorStop(0.55, `rgba(255,196,120,${0.08 + blaze * 0.2 + golden * 0.12})`);
      haze.addColorStop(1, "rgba(255,150,70,0)");
      ctx.fillStyle = haze;
      ctx.fillRect(0, horizonY - h * 0.14, w, h * 0.26);

      // ---------- The nova ----------
      if (t >= T.nova) {
        if (!novaFired) {
          novaFired = true;
          for (let i = 0; i < 520; i++) {
            const ang = Math.random() * Math.PI * 2;
            const sp = 260 + Math.random() * 1500;
            const life = 1.6 + Math.random() * 2.8;
            motes.push({
              x: sunX,
              y: sunY,
              vx: Math.cos(ang) * sp,
              vy: Math.sin(ang) * sp,
              r: 1 + Math.random() * 3.8,
              life,
              max: life,
              hue: 36 + Math.random() * 26,
            });
          }
        }
        const a = t - T.nova;
        // White-out that quickly settles into a warm halo.
        const flash = Math.max(0, 1 - a / 1.1);
        ctx.globalCompositeOperation = "source-over";
        ctx.fillStyle = `rgba(255,250,232,${flash * 0.94})`;
        ctx.fillRect(0, 0, w, h);
        ctx.globalCompositeOperation = "lighter";

        // Expanding shockwave rings of light.
        [0, 0.22, 0.5].forEach((delay, i) => {
          const age = a - delay;
          if (age <= 0 || age > 2.6) return;
          const k = age / 2.6;
          ctx.strokeStyle = `hsla(${45 + i * 8}, 100%, ${i === 0 ? 100 : 86}%, ${(1 - k) * 0.75})`;
          ctx.lineWidth = 52 * (1 - k) + 1;
          ctx.beginPath();
          ctx.arc(sunX, sunY, ease(k) * R * 1.3, 0, Math.PI * 2);
          ctx.stroke();
        });

        // Halo rings rotating behind the name.
        const haloR = Math.min(w, h) * 0.36;
        for (const hl of halos) {
          const ang = hl.a + t * 0.22;
          const x = cx + Math.cos(ang) * haloR * hl.r * 2;
          const y = h * 0.52 + Math.sin(ang) * haloR * hl.r * 0.9;
          const g2 = ctx.createRadialGradient(x, y, 0, x, y, hl.size * 16);
          g2.addColorStop(0, `hsla(${hl.hue}, 100%, 86%, 0.55)`);
          g2.addColorStop(1, "hsla(0,0%,0%,0)");
          ctx.fillStyle = g2;
          ctx.fillRect(x - hl.size * 16, y - hl.size * 16, hl.size * 32, hl.size * 32);
        }
      }

      // ---------- Motes ----------
      ctx.globalCompositeOperation = "lighter";
      for (let i = motes.length - 1; i >= 0; i--) {
        const m = motes[i];
        if (!m) continue;
        m.life -= dt;
        if (m.life <= 0) {
          motes.splice(i, 1);
          continue;
        }
        const drag = 1 - 1.4 * dt;
        m.vx *= drag;
        m.vy = m.vy * drag - 90 * dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        ctx.fillStyle = `hsla(${m.hue}, 100%, ${72 + m.life * 10}%, ${Math.min(1, (m.life / m.max) * 1.6)})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // ---------- Golden embers rising forever ----------
      if (t >= T.reveal && Math.random() < 0.7) {
        motes.push({
          x: Math.random() * w,
          y: h + 8,
          vx: (Math.random() - 0.5) * 30,
          vy: -(34 + Math.random() * 110),
          r: 0.9 + Math.random() * 2.6,
          life: 5 + Math.random() * 4,
          max: 5,
          hue: 40 + Math.random() * 25,
        });
      }

      // ---------- God sparks: four-point twinkles in the golden hour ----------
      if (t >= T.reveal && Math.random() < 0.28) {
        const sx = Math.random() * w;
        const sy = Math.random() * h * 0.9;
        const s = 3 + Math.random() * 7;
        ctx.strokeStyle = `rgba(255,244,206,${0.35 + Math.random() * 0.45})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(sx - s, sy);
        ctx.lineTo(sx + s, sy);
        ctx.moveTo(sx, sy - s);
        ctx.lineTo(sx, sy + s);
        ctx.stroke();
      }

      // DOM glow behind the title scales with the nova.
      const glow = glowRef.current;
      if (glow) {
        const k = t >= T.nova ? clamp(1 - (t - T.nova) / 4) : dawn * 0.45;
        const amp = reduced ? k * 0.4 : k;
        glow.style.opacity = String(Math.min(1, amp));
        glow.style.transform = `scale(${1 + amp * 0.4})`;
      }

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  const stageClass =
    stage === "silence"
      ? ""
      : stage === "dawn"
        ? "gl-dawn-on"
        : stage === "bloom"
          ? "gl-dawn-on gl-bloom-on"
          : stage === "nova"
            ? "gl-dawn-on gl-bloom-on gl-nova-on"
            : "gl-dawn-on gl-bloom-on gl-nova-on gl-reveal-on";

  return (
    <div
      className={`gl-root ${stageClass}`}
      role="dialog"
      aria-modal="true"
      aria-label={`Godlike power: ${power.name}`}
      onClick={() => canContinue && finish()}
    >
      <div className="gl-stage">
        <canvas ref={canvasRef} className="gl-canvas" aria-hidden />
        <div className="gl-sunrays" aria-hidden />
        <div className="gl-godbeam" aria-hidden />
        <div className="gl-vignette" aria-hidden />
        <div className="gl-halo" aria-hidden />
        <div className="gl-scrim" aria-hidden />
        <div ref={glowRef} className="gl-bloom" aria-hidden />

        {stage === "silence" && (
          <div className="gl-center">
            <p className="gl-intro">…</p>
          </div>
        )}

        {(stage === "dawn" || stage === "bloom") && cycle && (
          <div className="gl-center">
            <p key={cycle.name} className={`gl-cycle ${CLIMB_CLASS[cycle.rarity] ?? ""}`}>
              <span className="gl-cycle-label">{RARITY_LABEL[cycle.rarity]}</span>
              <span className="gl-cycle-name">{cycle.name}</span>
            </p>
          </div>
        )}

        {stage === "nova" && (
          <div className="gl-center">
            <p className="gl-sun" aria-hidden />
          </div>
        )}

        {stage === "reveal" && (
          <div className="gl-center gl-reveal">
            <p className="gl-title" aria-label={TITLE}>
              {TITLE.split("").map((ch, i) => (
                <span key={i} style={{ animationDelay: `${0.15 + i * 0.09}s` }}>
                  {ch}
                </span>
              ))}
            </p>
            <h2 className="gl-name">{power.name}</h2>
            <p className="gl-desc">{power.description}</p>
            <p className="gl-odds">{odds}</p>
            {canContinue && <p className="gl-continue">Click anywhere to continue</p>}
          </div>
        )}
      </div>

      {!canContinue && (
        <button
          type="button"
          className="gl-skip"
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
