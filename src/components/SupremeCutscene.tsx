"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { RARITY_CLASS } from "@/lib/rarity-style";
import { RARITY_LABEL, type Rarity, type Superpower } from "@/lib/superpower";
import { playNewTier, timelineFor } from "@/lib/sound";
import {
  applyCamera,
  clamp01,
  easeInOutSine,
  easeOutCubic,
  easeOutExpo,
  filmGrain,
  flashAt,
  handheld,
  lerp,
  mergeCamera,
  noise1,
  scanlines,
  shake,
  shotAt,
  vignette,
  type Camera,
} from "./cinema";

export type SupremeRarity = "divine" | "eternal" | "infinity" | "oblivion" | "singularity";

const SUPREME: SupremeRarity[] = ["divine", "eternal", "infinity", "oblivion", "singularity"];

/** True for the five one-in-millions-and-up tiers that use this cutscene. */
export function isSupreme(rarity: Rarity): rarity is SupremeRarity {
  return (SUPREME as Rarity[]).includes(rarity);
}

type Stage = "omen" | "gather" | "breach" | "reveal";

type Timeline = {
  omen: number;
  gather: number;
  breach: number;
  reveal: number;
  continue: number;
  end: number;
};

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
type Spark = { x: number; y: number; vx: number; vy: number; life: number; max: number; s: number };

type Scene = {
  ctx: CanvasRenderingContext2D;
  cfg: Cfg;
  w: number;
  h: number;
  /** Real elapsed seconds — drives camera and flashes. */
  t: number;
  /** Slow-motion warped seconds — drives particle motion. */
  s: number;
  /** 0..1 build progress toward the reveal. */
  k: number;
  T: Timeline;
  motes: Mote[];
  sparks: Spark[];
};

const TAU = Math.PI * 2;

function background(scene: Scene, top: string, bottom: string) {
  const { ctx, w, h } = scene;
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, top);
  sky.addColorStop(1, bottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
}

function bloom(scene: Scene, strength: number) {
  const { ctx, w, h, k } = scene;
  const cfg = scene.cfg;
  const cx = w / 2;
  const cy = h / 2;
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.8);
  g.addColorStop(0, `rgba(${cfg.core}, ${0.05 + k * 0.2 * strength})`);
  g.addColorStop(0.4, `rgba(${cfg.rim}, 0.05 * strength})`);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "source-over";
}

function shockRings(scene: Scene, colour: string, count: number, speed: number, maxR: number) {
  const { ctx, w, h, s } = scene;
  const cx = w / 2;
  const cy = h / 2;
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < count; i += 1) {
    const p = (s * speed + i / count) % 1;
    const r = p * maxR;
    ctx.strokeStyle = `rgba(${colour}, ${(1 - p) * 0.42})`;
    ctx.lineWidth = 1 + (1 - p) * 5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = "source-over";
}

/* ------------------------------- tier scenes ------------------------------ */

function paintDivine(scene: Scene) {
  const { ctx, w, h, s, k } = scene;
  const cfg = scene.cfg;
  const cx = w / 2;
  const rise = clamp01(k);

  background(scene, `hsl(234 62% ${2 + rise * 5}%)`, `hsl(28 62% ${3 + rise * 11}%)`);

  // Sun breaking the horizon.
  const sunY = h * (0.86 - rise * 0.34);
  const sun = ctx.createRadialGradient(cx, sunY, 0, cx, sunY, Math.min(w, h) * (0.24 + k * 0.3));
  sun.addColorStop(0, `rgba(${cfg.glow}, ${0.55 + k * 0.4})`);
  sun.addColorStop(0.35, `rgba(${cfg.core}, ${0.28 + k * 0.3})`);
  sun.addColorStop(1, "rgba(0,0,0,0)");
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, w, h);

  // God rays fanning from above.
  const ox = cx;
  const oy = -h * 0.22;
  for (let i = 0; i < 44; i += 1) {
    const angle = (i / 44) * TAU + s * 0.06;
    const spread = 0.028 + 0.016 * Math.sin(s * 1.4 + i * 0.6);
    const len = Math.max(w, h) * 2;
    const x1 = ox + Math.cos(angle - spread) * len;
    const y1 = oy + Math.sin(angle - spread) * len;
    const x2 = ox + Math.cos(angle + spread) * len;
    const y2 = oy + Math.sin(angle + spread) * len;
    const ray = ctx.createLinearGradient(ox, oy, (x1 + x2) / 2, (y1 + y2) / 2);
    const alpha = (0.035 + 0.075 * Math.abs(Math.sin(s * 1.1 + i * 0.7))) * (0.4 + k);
    ray.addColorStop(0, `rgba(${cfg.glow}, ${alpha})`);
    ray.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.closePath();
    ctx.fill();
  }

  // Descending column of light that widens as it lands.
  const colW = Math.min(w, h) * (0.03 + k * 0.16);
  const col = ctx.createLinearGradient(cx, 0, cx, h);
  col.addColorStop(0, `rgba(${cfg.glow}, ${0.5 + k * 0.35})`);
  col.addColorStop(0.6, `rgba(${cfg.core}, ${0.2 + k * 0.3})`);
  col.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(cx - colW * 0.35, 0);
  ctx.lineTo(cx + colW * 0.35, 0);
  ctx.lineTo(cx + colW, h * 0.92);
  ctx.lineTo(cx - colW, h * 0.92);
  ctx.closePath();
  ctx.fill();

  // Cloud band silhouettes.
  ctx.globalCompositeOperation = "source-over";
  for (let i = 0; i < 5; i += 1) {
    const y = h * (0.7 + i * 0.06) + Math.sin(s * 0.4 + i) * 6;
    ctx.fillStyle = `rgba(8, 6, 14, ${0.34 - i * 0.05})`;
    ctx.beginPath();
    ctx.ellipse(cx + Math.sin(i * 2.1) * w * 0.2, y, w * (0.7 - i * 0.08), h * 0.045, 0, 0, TAU);
    ctx.fill();
  }

  ctx.globalCompositeOperation = "lighter";
  shockRings(scene, cfg.core, 5, 0.16, Math.max(w, h) * 0.95);

  // Feathers of light drifting down.
  for (const m of scene.motes) {
    const y = ((m.y + s * m.s * 0.055) % 1) * h;
    const x = m.x * w + Math.sin(s * 0.8 + m.a) * 18;
    const size = 1 + m.s * 2.6;
    ctx.fillStyle = `rgba(${cfg.glow}, ${0.2 + m.s * 0.45})`;
    ctx.fillRect(x, y, size, size * 2.6);
  }
  ctx.globalCompositeOperation = "source-over";
}

function paintEternal(scene: Scene) {
  const { ctx, w, h, s, k } = scene;
  const cfg = scene.cfg;
  const cx = w / 2;
  const cy = h / 2;
  const unit = Math.min(w, h);

  background(scene, `hsl(212 60% ${2 + k * 4}%)`, `hsl(230 55% ${4 + k * 7}%)`);

  // Concentric clock faces, alternating direction.
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 11; i += 1) {
    const r = (0.1 + i * 0.085) * unit * (0.84 + k * 0.42);
    const dir = i % 2 === 0 ? 1 : -1;
    const rot = s * dir * (0.18 + i * 0.055);
    ctx.strokeStyle = `rgba(${cfg.core}, ${0.46 - i * 0.033})`;
    ctx.lineWidth = i === 0 ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.stroke();

    const ticks = 12 + i * 4;
    for (let j = 0; j < ticks; j += 1) {
      const a = rot + (j / ticks) * TAU;
      const inner = r - (j % 3 === 0 ? 20 : 9);
      ctx.strokeStyle = `rgba(${cfg.glow}, ${0.4 - i * 0.028})`;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      ctx.stroke();
    }
  }

  // Sweep hand with a motion trail.
  const sweep = s * 1.15;
  for (let i = 0; i < 14; i += 1) {
    const a = sweep - i * 0.035;
    const len = unit * (0.44 + k * 0.14);
    ctx.strokeStyle = `rgba(${cfg.glow}, ${(1 - i / 14) * 0.5})`;
    ctx.lineWidth = Math.max(1, 4 - i * 0.24);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
    ctx.stroke();
  }

  // Ripples falling upward — time running backwards.
  for (let i = 0; i < 4; i += 1) {
    const p = (s * 0.28 + i * 0.25) % 1;
    ctx.strokeStyle = `rgba(${cfg.core}, ${(1 - p) * 0.3})`;
    ctx.lineWidth = 1 + (1 - p) * 3;
    ctx.beginPath();
    ctx.arc(cx, cy, (1 - p) * unit * 0.8, 0, TAU);
    ctx.stroke();
  }

  for (const m of scene.motes) {
    const a = m.a + s * (0.3 + m.s);
    const rr = ((m.y + s * 0.02 * (1 + m.s)) % 1) * unit * 0.66;
    const fade = 1 - rr / (unit * 0.66);
    ctx.fillStyle = `rgba(${cfg.glow}, ${0.55 * fade})`;
    ctx.fillRect(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 2.4, 2.4);
  }
  ctx.globalCompositeOperation = "source-over";
}

function paintInfinity(scene: Scene) {
  const { ctx, w, h, s, k } = scene;
  const cfg = scene.cfg;
  const cx = w / 2;
  const cy = h / 2;
  const unit = Math.min(w, h);

  background(scene, `hsl(268 55% ${2 + k * 4}%)`, `hsl(250 50% ${3 + k * 6}%)`);

  // Recursive frames falling into the vanishing point.
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 34; i += 1) {
    const p = (i / 34 + s * 0.16) % 1;
    const size = unit * 0.015 + Math.pow(p, 3.1) * unit * 0.5;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(p * 1.5 + s * 0.1);
    ctx.strokeStyle = `rgba(${cfg.core}, ${0.08 + p * 0.5})`;
    ctx.lineWidth = 1 + p * 2.6;
    ctx.strokeRect(-size, -size, size * 2, size * 2);
    ctx.restore();
  }

  // The loop symbol itself, breathing.
  const R = unit * (0.095 + 0.014 * Math.sin(s * 1.6)) * (1 + k * 0.35);
  ctx.strokeStyle = `rgba(${cfg.glow}, ${0.45 + 0.3 * Math.sin(s * 2)})`;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx - R, cy, R, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + R, cy, R, 0, TAU);
  ctx.stroke();

  // Radial streaks.
  for (const m of scene.motes) {
    const a = m.a + s * 0.045;
    const r0 = m.x * unit * 0.7;
    const r1 = r0 + 26 + m.s * 80;
    ctx.strokeStyle = `rgba(${cfg.core}, ${0.12 + m.s * 0.32})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = "source-over";
}

function paintOblivion(scene: Scene) {
  const { ctx, w, h, s, k } = scene;
  const cfg = scene.cfg;
  const cx = w / 2;
  const cy = h / 2;
  const horizon = Math.min(w, h) * (0.1 + k * 0.28);

  background(scene, `hsl(6 55% ${2 + k * 3}%)`, "#040004");

  // Accretion disk: matter spiralling in.
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 34; i += 1) {
    const rr = horizon * (1.25 + i * 0.15);
    ctx.strokeStyle = `rgba(${cfg.core}, ${0.5 / (1 + i * 0.13)})`;
    ctx.lineWidth = Math.max(1, 5 - i * 0.12);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rr, rr * 0.3, s * (0.45 + i * 0.04), 0, Math.PI * 1.65);
    ctx.stroke();
  }
  for (const m of scene.motes) {
    const life = (m.a + s * (0.2 + m.s * 0.32)) % 1;
    const rr = horizon * (3.4 * (1 - life) + 1);
    const ang = m.x * TAU + life * 5.4;
    const x = cx + Math.cos(ang) * rr;
    const y = cy + Math.sin(ang) * rr * 0.32;
    const size = 1.5 + m.s * 2.4;
    ctx.fillStyle = `rgba(${cfg.glow}, ${Math.min(1, life * 1.6) * 0.85})`;
    ctx.fillRect(x, y, size, size);
  }

  // Corona then the event horizon itself.
  const corona = ctx.createRadialGradient(cx, cy, horizon * 0.9, cx, cy, horizon * 2.1);
  corona.addColorStop(0, `rgba(${cfg.core}, 0.75)`);
  corona.addColorStop(0.45, `rgba(${cfg.rim}, 0.22)`);
  corona.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = corona;
  ctx.beginPath();
  ctx.arc(cx, cy, horizon * 2.1, 0, TAU);
  ctx.fill();

  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.arc(cx, cy, horizon, 0, TAU);
  ctx.fill();

  // Light bending around the rim.
  ctx.globalCompositeOperation = "lighter";
  ctx.strokeStyle = `rgba(${cfg.glow}, ${0.5 + 0.25 * Math.sin(s * 3)})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, horizon * 1.02, 0, TAU);
  ctx.stroke();
  ctx.globalCompositeOperation = "source-over";
}

function paintSingularity(scene: Scene) {
  const { ctx, w, h, s, k } = scene;
  const cfg = scene.cfg;
  const cx = w / 2;
  const cy = h / 2;

  background(scene, `hsl(190 45% ${2 + k * 3}%)`, "#010208");

  // Reality grid, warped toward the centre.
  ctx.globalCompositeOperation = "lighter";
  ctx.strokeStyle = `rgba(${cfg.rim}, 0.2)`;
  ctx.lineWidth = 1;
  for (let i = 0; i < 26; i += 1) {
    const y0 = (i / 26) * h;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 16) {
      const d = Math.abs(x - cx) / cx;
      const y = y0 + Math.sin(x * 0.011 + s * 2.6 + i) * (9 + k * 40) * d;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 26; i += 1) {
    const x0 = (i / 26) * w;
    ctx.beginPath();
    for (let y = 0; y <= h; y += 16) {
      const d = Math.abs(y - cy) / cy;
      const x = x0 + Math.cos(y * 0.01 + s * 2.1 + i) * (7 + k * 30) * d;
      if (y === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Broken scan slices with colour separation.
  const slices = 7 + Math.floor(k * 26);
  for (let i = 0; i < slices; i += 1) {
    const n1 = noise1(i * 3.7 + Math.floor(s * 12));
    const n2 = noise1(i * 5.1 + Math.floor(s * 9) + 2);
    const y = n1 * h;
    const bh = 2 + n2 * 24;
    const dx = (n2 - 0.5) * (26 + k * 260);
    const col = n1 > 0.5 ? cfg.core : cfg.rim;
    ctx.fillStyle = `rgba(${col}, ${0.06 + n2 * 0.26})`;
    ctx.fillRect(dx, y, w, bh);
  }

  // Fracture lines crawling out of the tear.
  for (let i = 0; i < 9; i += 1) {
    const base = (i / 9) * TAU + s * 0.12;
    ctx.strokeStyle = `rgba(${cfg.glow}, ${0.1 + k * 0.3})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    let px = cx;
    let py = cy;
    ctx.moveTo(px, py);
    for (let seg = 0; seg < 7; seg += 1) {
      const step = (seg + 1) * 26;
      px = cx + Math.cos(base + (noise1(i * 9 + seg) - 0.5) * 0.7) * step;
      py = cy + Math.sin(base + (noise1(i * 9 + seg + 3) - 0.5) * 0.7) * step;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  for (const m of scene.motes) {
    const a = m.a + s * 0.5;
    const rr = (m.x * 0.85 + 0.06) * Math.max(w, h);
    ctx.save();
    ctx.translate(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    ctx.rotate(a * 2);
    ctx.fillStyle = `rgba(${cfg.glow}, 0.4)`;
    ctx.fillRect(0, 0, 14 + m.s * 28, 2 + m.s * 4);
    ctx.restore();
  }
  ctx.globalCompositeOperation = "source-over";
}

function paintCore(scene: Scene) {
  const { ctx, w, h, s, T, sparks } = scene;
  const cfg = scene.cfg;
  const cx = w / 2;
  const cy = h / 2;
  const since = Math.max(0, s - T.reveal);

  // The core only exists after the cut to the reveal.
  if (scene.t < T.reveal) return;

  const grow = easeOutCubic(clamp01(since / 1.1));
  const R = Math.min(w, h) * (0.02 + grow * 0.13);

  ctx.globalCompositeOperation = "lighter";
  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 6);
  halo.addColorStop(0, `rgba(${cfg.glow}, 0.95)`);
  halo.addColorStop(0.18, `rgba(${cfg.core}, 0.42)`);
  halo.addColorStop(0.55, `rgba(${cfg.rim}, 0.14)`);
  halo.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.5, 0, TAU);
  ctx.fill();

  for (let i = 0; i < 3; i += 1) {
    const p = (since * 0.55 + i / 3) % 1;
    ctx.strokeStyle = `rgba(${cfg.core}, ${(1 - p) * 0.5})`;
    ctx.lineWidth = 2 + (1 - p) * 4;
    ctx.beginPath();
    ctx.arc(cx, cy, R + p * Math.min(w, h) * 0.7, 0, TAU);
    ctx.stroke();
  }

  for (const sp of sparks) {
    if (sp.life <= 0) continue;
    const a = sp.life / sp.max;
    ctx.fillStyle = `rgba(${cfg.glow}, ${a * 0.9})`;
    ctx.fillRect(sp.x, sp.y, 1.6 + sp.s * 2.2, 1.6 + sp.s * 2.2);
  }
  ctx.globalCompositeOperation = "source-over";
}

/* -------------------------------- director -------------------------------- */

const PAINTERS: Record<SupremeRarity, (scene: Scene) => void> = {
  divine: paintDivine,
  eternal: paintEternal,
  infinity: paintInfinity,
  oblivion: paintOblivion,
  singularity: paintSingularity,
};

/** Four hard cuts: approach → gather → breach → reveal. */
function director(t: number, T: Timeline, shot: number, prog: number): Camera {
  if (shot === 0) {
    // Slow push-in from a locked-off wide.
    return mergeCamera(handheld(t, 3.2), {
      x: 0,
      y: 0,
      zoom: lerp(1.02, 1.16, easeInOutSine(prog)),
      roll: lerp(-0.005, 0.002, prog),
    });
  }
  if (shot === 1) {
    // Pull back while the pressure builds.
    return mergeCamera(handheld(t, 2.1), shake(t, 1.4 + prog * 4.5, 18), {
      x: 0,
      y: 0,
      zoom: lerp(1.16, 1.0, easeOutCubic(prog)),
      roll: 0,
    });
  }
  if (shot === 2) {
    // Whip in, then settle hard.
    const amp = 26 * (1 - easeOutCubic(prog)) + 2;
    return mergeCamera(handheld(t, 1.2), shake(t, amp, 31), {
      x: 0,
      y: 0,
      zoom: lerp(1.72, 1.04, easeOutExpo(prog)),
      roll: lerp(0.022, 0, prog),
    });
  }
  const settle = clamp01((t - T.reveal) / Math.max(1, T.end - T.reveal));
  const amp = 18 * Math.pow(1 - clamp01((t - T.reveal) / 1.5), 2);
  return mergeCamera(handheld(t, 1.5), shake(t, amp, 24), {
    x: 0,
    y: 0,
    zoom: lerp(1.0, 1.07, easeOutCubic(settle)),
    roll: 0,
  });
}

/* -------------------------------- component ------------------------------- */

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
  const T = timelineFor(power.rarity) as unknown as Timeline;
  const title = RARITY_LABEL[power.rarity];

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stage, setStage] = useState<Stage>("omen");
  const [canContinue, setCanContinue] = useState(false);
  const [impact, setImpact] = useState(0);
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
    at(T.breach, () => {
      setStage("breach");
      setImpact((n) => n + 1);
    });
    at(T.reveal, () => {
      setStage("reveal");
      setImpact((n) => n + 1);
    });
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

  // Canvas loop: four shots per tier, all driven by elapsed time.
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

    const motes: Mote[] = Array.from({ length: 150 }, () => ({
      x: Math.random(),
      y: Math.random(),
      s: 0.25 + Math.random(),
      a: Math.random() * TAU,
    }));

    const sparks: Spark[] = Array.from({ length: 110 }, () => ({
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      max: 1,
      s: 0.3 + Math.random(),
    }));
    let sparksSpawned = false;

    const cuts = [T.omen, T.gather, T.breach, T.reveal];
    let raf = 0;
    const start = performance.now();
    let prev = start;
    let sceneTime = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const t = (now - start) / 1000;
      const shot = shotAt(cuts, t);

      // Slow motion through the breach and into the reveal.
      const rate = shot.index === 2 ? 0.34 : shot.index === 3 ? 0.62 : 1;
      sceneTime += dt * rate;

      const k = clamp01(t / Math.max(0.5, T.reveal));
      const w = canvas.width / dpr;
      const h = canvas.height / dpr;

      if (t >= T.reveal && !sparksSpawned) {
        sparksSpawned = true;
        for (const sp of sparks) {
          const a = Math.random() * TAU;
          const speed = 60 + Math.random() * 460;
          sp.x = w / 2;
          sp.y = h / 2;
          sp.vx = Math.cos(a) * speed;
          sp.vy = Math.sin(a) * speed * 0.7;
          sp.life = sp.max = 0.7 + Math.random() * 1.5;
        }
      }
      if (sparksSpawned) {
        for (const sp of sparks) {
          if (sp.life <= 0) continue;
          sp.life -= dt;
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.vx *= 0.985;
          sp.vy *= 0.985;
        }
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, w, h);

      const cam = director(t, T, shot.index, shot.progress);
      ctx.save();
      applyCamera(ctx, cam, w, h);
      PAINTERS[tier]({ ctx, w, h, t, s: sceneTime, k, T, motes, sparks, cfg: meta });
      paintCore({ ctx, w, h, t, s: sceneTime, k, T, motes, sparks, cfg: meta });
      ctx.restore();

      // Lens and film treatment, outside the camera.
      vignette(ctx, w, h, 0.72);
      scanlines(ctx, w, h, 0.05, 4);
      filmGrain(ctx, w, h, 0.055, Math.floor(t * 60));

      const breachFlash = flashAt(t, T.breach, 0.26) * 0.9;
      const revealFlash = flashAt(t, T.reveal, 0.7);
      const flash = Math.max(breachFlash, revealFlash);
      if (flash > 0.004) {
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = `rgba(${meta.glow}, ${flash})`;
        ctx.fillRect(0, 0, w, h);
        ctx.globalCompositeOperation = "source-over";
      }

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
    // Primitive deps only: a fresh timeline object must never restart the loop
    // and reset the clock mid-cutscene.
  }, [tier, meta, T.omen, T.gather, T.breach, T.reveal, T.end]);

  const revealed = stage === "reveal";
  const stageLine =
    stage === "omen" ? meta.lines[0] : stage === "gather" ? meta.lines[1] : meta.lines[2];

  return (
    <div className="cine-root" style={{ "--cine-core": meta.core } as CSSProperties}>
      <canvas ref={canvasRef} className="cine-canvas" aria-hidden />

      <div className="cine-bar cine-bar-top" aria-hidden />
      <div className="cine-bar cine-bar-bottom" aria-hidden />

      {impact > 0 && <div key={`impact-${impact}`} className="cine-impact" aria-hidden />}

      <button type="button" className="cine-skip" onClick={finish}>
        Skip
      </button>

      <div className="cine-ui">
        <p className="cine-eyebrow">{meta.eyebrow}</p>

        <p key={stage} className={`cine-stage${revealed ? " cine-stage-gone" : ""}`}>
          {stageLine}
        </p>

        <div className={`cine-title-wrap${revealed ? " cine-title-in" : ""}`}>
          <span className="cine-title-ghost cine-title-r" aria-hidden>
            {title}
          </span>
          <span className="cine-title-ghost cine-title-b" aria-hidden>
            {title}
          </span>
          <h1 className={`${RARITY_CLASS[power.rarity]} cine-title-main`}>{title}</h1>
        </div>

        <p className={`cine-sub${revealed ? " cine-in" : ""}`}>{meta.subtitle}</p>
        <p className={`cine-name${revealed ? " cine-in" : ""}`}>{power.name}</p>
        <p className={`cine-desc${revealed ? " cine-in" : ""}`}>{power.description}</p>
        <p className={`cine-odds${revealed ? " cine-in" : ""}`}>{odds}</p>

        <button
          type="button"
          className="cine-continue"
          onClick={finish}
          disabled={!canContinue}
          style={{ opacity: canContinue ? 1 : 0, pointerEvents: canContinue ? "auto" : "none" }}
        >
          Continue
        </button>
      </div>
    </div>
  );
}
