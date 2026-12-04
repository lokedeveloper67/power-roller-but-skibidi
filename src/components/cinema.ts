"use client";

/**
 * Shared cinematic primitives for the rare-tier cutscenes.
 *
 * Everything here is deterministic per timestamp so shake, grain and flashes
 * stay stable across frames instead of strobing randomly.
 */

export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

export const easeOutExpo = (k: number): number => (k >= 1 ? 1 : 1 - Math.pow(2, -10 * k));
export const easeInCubic = (k: number): number => k * k * k;
export const easeOutCubic = (k: number): number => 1 - Math.pow(1 - k, 3);
export const easeInOutSine = (k: number): number => -(Math.cos(Math.PI * k) - 1) / 2;

/** Stable pseudo-random in [0,1) for a seed. */
export function noise1(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export type Camera = { x: number; y: number; zoom: number; roll: number };

export const CAMERA_REST: Camera = { x: 0, y: 0, zoom: 1, roll: 0 };

/** Slow handheld drift so a locked-off shot still breathes. */
export function handheld(t: number, amp: number, speed = 0.55): Camera {
  return {
    x: (Math.sin(t * speed) + Math.sin(t * speed * 2.31 + 1.7) * 0.5) * amp,
    y: (Math.cos(t * speed * 0.87) + Math.cos(t * speed * 1.93 + 0.4) * 0.5) * amp,
    zoom: 1,
    roll: Math.sin(t * speed * 0.43) * amp * 0.0006,
  };
}

/** Impact shake; amplitude is the peak pixel offset. */
export function shake(t: number, amp: number, freq = 27): Camera {
  if (amp <= 0.01) return { ...CAMERA_REST };
  return {
    x: (Math.sin(t * freq) * 0.62 + Math.sin(t * freq * 1.71 + 1.3) * 0.38) * amp,
    y: (Math.cos(t * freq * 1.13) * 0.62 + Math.cos(t * freq * 2.07 + 0.7) * 0.38) * amp,
    zoom: 1,
    roll: Math.sin(t * freq * 0.63) * amp * 0.0011,
  };
}

export function mergeCamera(...parts: Camera[]): Camera {
  return parts.reduce<Camera>(
    (acc, p) => ({
      x: acc.x + p.x,
      y: acc.y + p.y,
      zoom: acc.zoom * p.zoom,
      roll: acc.roll + p.roll,
    }),
    { ...CAMERA_REST },
  );
}

/** Applies a camera about the frame centre. Call inside save()/restore(). */
export function applyCamera(
  ctx: CanvasRenderingContext2D,
  cam: Camera,
  w: number,
  h: number,
): void {
  ctx.translate(w / 2 + cam.x, h / 2 + cam.y);
  if (cam.roll) ctx.rotate(cam.roll);
  const z = Math.max(0.05, cam.zoom);
  ctx.scale(z, z);
  ctx.translate(-w / 2, -h / 2);
}

/** White/coloured flash decaying from `at`; returns 0 outside the window. */
export function flashAt(t: number, at: number, dur: number): number {
  const d = t - at;
  if (d < 0 || d >= dur) return 0;
  const k = 1 - d / dur;
  return k * k;
}

/** Hard-cut scheduler: shot index, time inside the shot, and its progress. */
export function shotAt(
  cuts: number[],
  t: number,
): { index: number; local: number; progress: number } {
  let index = 0;
  while (index + 1 < cuts.length && t >= (cuts[index + 1] ?? Number.POSITIVE_INFINITY)) {
    index += 1;
  }
  const start = cuts[index] ?? 0;
  const end = cuts[index + 1] ?? start + 1;
  return { index, local: t - start, progress: clamp01((t - start) / Math.max(0.001, end - start)) };
}

let grainTile: HTMLCanvasElement | null = null;
const grainPatterns = new WeakMap<CanvasRenderingContext2D, CanvasPattern>();

function grainPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  const cached = grainPatterns.get(ctx);
  if (cached) return cached;
  if (typeof document === "undefined") return null;
  if (!grainTile) {
    const c = document.createElement("canvas");
    c.width = 160;
    c.height = 160;
    const g = c.getContext("2d");
    if (!g) return null;
    const img = g.createImageData(160, 160);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 120 + (Math.random() * 2 - 1) * 118;
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    grainTile = c;
  }
  const pat = ctx.createPattern(grainTile, "repeat");
  if (pat) grainPatterns.set(ctx, pat);
  return pat;
}

/** Animated 35mm grain: one cached tile, offset per frame. */
export function filmGrain(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  alpha: number,
  seed: number,
): void {
  if (alpha <= 0.002) return;
  const pat = grainPattern(ctx);
  if (!pat) return;
  ctx.save();
  ctx.globalCompositeOperation = "overlay";
  ctx.globalAlpha = alpha;
  ctx.fillStyle = pat;
  ctx.translate(-noise1(seed) * 160, -noise1(seed + 7.7) * 160);
  ctx.fillRect(0, 0, w + 160, h + 160);
  ctx.restore();
}

export function vignette(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  strength: number,
): void {
  const g = ctx.createRadialGradient(
    w / 2,
    h / 2,
    Math.min(w, h) * 0.2,
    w / 2,
    h / 2,
    Math.max(w, h) * 0.8,
  );
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, `rgba(0,0,0,${clamp01(strength)})`);
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

export function scanlines(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  alpha: number,
  gap = 4,
): void {
  if (alpha <= 0.002) return;
  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = `rgba(0,0,0,${clamp01(alpha)})`;
  for (let y = 0; y < h; y += gap) ctx.fillRect(0, y, w, 1);
  ctx.restore();
}
