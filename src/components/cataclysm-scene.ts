/**
 * Cataclysmic cutscene renderer.
 *
 * One continuous shot that keeps pulling back:
 *   1. a city skyline taking nuclear hits
 *   2. the camera rises and the whole country burns
 *   3. it keeps rising until the planet fills the frame
 *   4. Earth cracks, detonates, and the debris field clears for the name
 *
 * Everything is deterministic (seeded hash) so the skyline, coastline and
 * continents never flicker between frames.
 */

export interface SceneTimeline {
  omen: number;
  gather: number;
  breach: number;
  reveal: number;
  continue: number;
  end: number;
}

export interface CataclysmScene {
  draw(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    t: number,
    dt: number,
    tl: SceneTimeline,
  ): number;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a: number, b: number, v: number) => {
  const k = clamp01((v - a) / (b - a || 1));
  return k * k * (3 - 2 * k);
};
const easeOut = (k: number) => 1 - Math.pow(1 - clamp01(k), 3);

/** Stable pseudo-random: same index always returns the same value. */
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

interface Debris {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  size: number;
  hue: number;
  life: number;
  max: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  hue: number;
  size: number;
}

interface Star {
  x: number;
  y: number;
  r: number;
  tw: number;
}

interface Dot {
  x: number;
  y: number;
  kill: number;
}

export function createCataclysmScene(): CataclysmScene {
  /** First nukes land on the city at these times (seconds). */
  const STRIKES = [2.15, 3.3, 4.2, 5.05, 5.8];

  let city: HTMLCanvasElement | null = null;
  let cityW = 0;
  let cityH = 0;

  let stars: Star[] = [];
  let starW = 0;
  let starH = 0;

  let land: [number, number][] = [];
  let dots: Dot[] = [];
  let landKey = "";

  const debris: Debris[] = [];
  const sparks: Spark[] = [];
  let blasted = false;
  let blastAt = -1;

  /* ---------------------------------------------------------------- city */

  const buildCity = (w: number, h: number) => {
    if (city && cityW === w && cityH === h) return city;
    const cv = document.createElement("canvas");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.floor(w * dpr);
    cv.height = Math.floor(h * dpr);
    const c = cv.getContext("2d");
    if (c) {
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      const base = h * 0.84;
      for (let row = 0; row < 2; row++) {
        const depth = row === 0 ? 0.7 : 1;
        const count = row === 0 ? 24 : 15;
        for (let i = 0; i < count; i++) {
          const seed = row * 100 + i;
          const bw = (0.035 + hash(seed) * 0.055) * w * depth;
          const bx = (i / count) * w + hash(seed + 7) * (w / count) * 0.55;
          const bh = (0.1 + hash(seed + 3) * 0.42) * h * depth;
          const top = base - bh;
          c.fillStyle = row === 0 ? "rgba(12,14,24,0.9)" : "#06060c";
          c.fillRect(bx, top, bw, bh + 4);
          const cols = Math.max(2, Math.floor(bw / 13));
          const rows = Math.max(3, Math.floor(bh / 17));
          for (let r = 0; r < rows; r++) {
            for (let col = 0; col < cols; col++) {
              const lit = hash(seed * 31 + r * 7 + col * 3);
              if (lit > 0.5) continue;
              const warm = hash(seed + r * 13 + col * 5);
              c.fillStyle =
                warm > 0.45 ? "rgba(255,212,148,0.85)" : "rgba(158,198,255,0.72)";
              c.fillRect(bx + 3 + col * 12, top + 6 + r * 16, 3.6, 4.8);
            }
          }
          if (hash(seed + 11) > 0.72) {
            c.fillStyle = "rgba(110,124,158,0.55)";
            c.fillRect(bx + bw / 2, top - h * 0.035, 1.5, h * 0.035);
          }
        }
      }
    }
    city = cv;
    cityW = w;
    cityH = h;
    return cv;
  };

  const mushroom = (
    ctx: CanvasRenderingContext2D,
    mx: number,
    ground: number,
    age: number,
    power: number,
    scale: number,
    h: number,
  ) => {
    const grow = easeOut(age / 2.8);
    const rise = h * 0.44 * grow * power;
    const capR = scale * 0.05 * (0.3 + grow) * power;
    const topY = ground - rise;

    const stem = ctx.createLinearGradient(mx, ground, mx, topY);
    stem.addColorStop(0, "rgba(255,146,44,0.6)");
    stem.addColorStop(0.55, "rgba(206,88,30,0.34)");
    stem.addColorStop(1, "rgba(112,58,40,0.16)");
    ctx.strokeStyle = stem;
    ctx.lineWidth = Math.max(2, capR * 0.44);
    ctx.beginPath();
    ctx.moveTo(mx, ground);
    ctx.quadraticCurveTo(mx + Math.sin(age * 1.7) * capR * 0.14, ground - rise * 0.5, mx, topY);
    ctx.stroke();

    const cap = ctx.createRadialGradient(
      mx,
      topY - capR * 0.25,
      capR * 0.08,
      mx,
      topY,
      capR * 1.55,
    );
    cap.addColorStop(0, `rgba(255,238,196,${0.9 - grow * 0.3})`);
    cap.addColorStop(0.38, "rgba(255,152,54,0.68)");
    cap.addColorStop(1, "rgba(110,38,18,0)");
    ctx.fillStyle = cap;
    ctx.beginPath();
    ctx.ellipse(mx, topY, capR * 1.55, capR * 0.98, 0, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + age * 0.7;
      ctx.beginPath();
      ctx.arc(
        mx + Math.cos(a) * capR * 0.9,
        topY + Math.sin(a) * capR * 0.42,
        capR * (0.24 + 0.12 * hash(i + age)),
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = `rgba(255,${150 + i * 13},82,${0.22 * (1 - grow * 0.35)})`;
      ctx.fill();
    }
  };

  /* --------------------------------------------------------------- world */

  const buildLand = (w: number, h: number) => {
    const key = `${Math.round(w)}x${Math.round(h)}`;
    if (landKey === key) return;
    landKey = key;
    land = [];
    const rx = w * 0.44;
    const ry = h * 0.34;
    for (let i = 0; i < 74; i++) {
      const a = (i / 74) * Math.PI * 2;
      const wob =
        0.72 +
        0.2 * Math.sin(a * 3.1 + 1.2) +
        0.12 * Math.sin(a * 7.3 + 0.4) +
        0.08 * hash(i * 3.7);
      land.push([w / 2 + Math.cos(a) * rx * wob, h / 2 + Math.sin(a) * ry * wob]);
    }
    dots = [];
    for (let i = 0; i < 54; i++) {
      const a = hash(i * 5.1) * Math.PI * 2;
      const d = Math.sqrt(hash(i * 9.3)) * 0.82;
      dots.push({
        x: w / 2 + Math.cos(a) * rx * d,
        y: h / 2 + Math.sin(a) * ry * d,
        kill: 0.5 + 3.4 * hash(i * 13.7),
      });
    }
  };

  const buildStars = (w: number, h: number) => {
    if (stars.length && starW === w && starH === h) return;
    starW = w;
    starH = h;
    stars = Array.from({ length: 460 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 0.4 + Math.random() * 1.5,
      tw: Math.random() * Math.PI * 2,
    }));
  };

  /* ---------------------------------------------------------------- draw */

  const draw = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    t: number,
    dt: number,
    tl: SceneTimeline,
  ): number => {
    const cx = w / 2;
    const cy = h / 2;
    const scale = Math.min(w, h);

    const cityEnd = tl.gather;
    const countryEnd = tl.breach;
    const spaceFull = tl.breach + 3.4;
    const crackStart = tl.reveal - 3;
    const blast = tl.reveal - 1;

    let shake = 0;

    const cityA = 1 - smooth(cityEnd - 1.2, cityEnd + 0.4, t);
    const countryA =
      smooth(cityEnd - 0.9, cityEnd + 0.7, t) * (1 - smooth(countryEnd - 1.1, countryEnd + 0.8, t));
    const spaceA = smooth(countryEnd - 1, countryEnd + 1.7, t);

    /* ---------------------------------------------------- space backdrop */

    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#02030a";
    ctx.fillRect(0, 0, w, h);

    if (spaceA > 0.01) {
      buildStars(w, h);
      ctx.save();
      ctx.globalAlpha = spaceA;
      for (const s of stars) {
        const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * 1.6 + s.tw));
        ctx.fillStyle = `rgba(214,228,255,${tw * 0.85})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // faint nebula so the void is not flat black
      const neb = ctx.createRadialGradient(
        cx + w * 0.18,
        cy - h * 0.22,
        0,
        cx + w * 0.18,
        cy - h * 0.22,
        scale * 0.9,
      );
      neb.addColorStop(0, "rgba(70,110,190,0.16)");
      neb.addColorStop(0.5, "rgba(60,40,120,0.08)");
      neb.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = neb;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    /* ------------------------------------------------------------- Earth */

    if (spaceA > 0.01) {
      const grow = smooth(countryEnd - 0.8, spaceFull, t);
      const earthR = scale * (0.045 + 0.265 * easeOut(grow));
      const ex = cx;
      const ey = cy + (1 - easeOut(grow)) * h * 0.16;

      const crackP = clamp01((t - crackStart) / Math.max(0.4, blast - crackStart));
      const blastAge = blastAt >= 0 ? t - blastAt : -1;
      const gone = blastAge >= 0 ? clamp01(blastAge / 1.1) : 0;

      ctx.save();
      ctx.globalAlpha = spaceA;

      // atmosphere halo
      const atm = ctx.createRadialGradient(ex, ey, earthR * 0.9, ex, ey, earthR * 1.42);
      atm.addColorStop(0, "rgba(120,190,255,0.42)");
      atm.addColorStop(0.55, "rgba(64,126,255,0.16)");
      atm.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = atm;
      ctx.beginPath();
      ctx.arc(ex, ey, earthR * 1.42, 0, Math.PI * 2);
      ctx.fill();

      if (gone < 1) {
        const rr = earthR * (1 - gone * 0.18);

        // ocean
        const ocean = ctx.createRadialGradient(
          ex - rr * 0.34,
          ey - rr * 0.4,
          rr * 0.1,
          ex,
          ey,
          rr * 1.02,
        );
        ocean.addColorStop(0, "#4a8cc0");
        ocean.addColorStop(0.42, "#21547c");
        ocean.addColorStop(0.8, "#0e2743");
        ocean.addColorStop(1, "#050d1c");
        ctx.beginPath();
        ctx.arc(ex, ey, rr, 0, Math.PI * 2);
        ctx.fillStyle = ocean;
        ctx.fill();

        // continents + clouds, clipped to the sphere
        ctx.save();
        ctx.beginPath();
        ctx.arc(ex, ey, rr, 0, Math.PI * 2);
        ctx.clip();

        for (let i = 0; i < 8; i++) {
          const a0 = hash(i * 13.1) * Math.PI * 2;
          const d = hash(i * 17.7) * rr * 0.72;
          const bx = ex + Math.cos(a0) * d;
          const by = ey + Math.sin(a0) * d * 0.92;
          ctx.beginPath();
          ctx.ellipse(
            bx,
            by,
            rr * (0.16 + hash(i * 23.3) * 0.3),
            rr * (0.12 + hash(i * 29.1) * 0.26),
            hash(i * 31.9) * Math.PI,
            0,
            Math.PI * 2,
          );
          ctx.fillStyle = `rgba(${40 + Math.floor(hash(i) * 26)},${74 + Math.floor(hash(i + 5) * 30)},${52 + Math.floor(hash(i + 9) * 22)},0.94)`;
          ctx.fill();
        }

        ctx.globalCompositeOperation = "lighter";
        for (let i = 0; i < 18; i++) {
          const a0 = hash(i * 7.3) * Math.PI * 2 + t * 0.03;
          const d = hash(i * 11.9) * rr * 0.88;
          ctx.beginPath();
          ctx.ellipse(
            ex + Math.cos(a0) * d,
            ey + Math.sin(a0) * d * 0.88,
            rr * (0.1 + hash(i * 5.5) * 0.18),
            rr * (0.02 + hash(i * 3.3) * 0.045),
            hash(i * 19.1) * Math.PI,
            0,
            Math.PI * 2,
          );
          ctx.fillStyle = `rgba(226,240,255,${0.05 + hash(i) * 0.09})`;
          ctx.fill();
        }
        ctx.globalCompositeOperation = "source-over";

        // impact scars: the country we just watched die
        for (let i = 0; i < 14; i++) {
          const a0 = hash(i * 41.3) * Math.PI * 2;
          const d = hash(i * 43.7) * rr * 0.78;
          const px = ex + Math.cos(a0) * d;
          const py = ey + Math.sin(a0) * d * 0.92;
          const pulse = 0.55 + 0.45 * Math.sin(t * 4 + i);
          const glow = ctx.createRadialGradient(px, py, 0, px, py, rr * 0.14);
          glow.addColorStop(0, `rgba(255,190,90,${0.55 * pulse})`);
          glow.addColorStop(1, "rgba(255,80,20,0)");
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(px, py, rr * 0.14, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = `rgba(255,236,190,${0.7 * pulse})`;
          ctx.beginPath();
          ctx.arc(px, py, Math.max(1, rr * 0.012), 0, Math.PI * 2);
          ctx.fill();
        }

        // fissures spreading across the crust
        if (crackP > 0) {
          ctx.globalCompositeOperation = "lighter";
          for (let i = 0; i < 11; i++) {
            const a0 = hash(i * 3.7) * Math.PI * 2;
            const start = rr * (0.25 + hash(i * 5.1) * 0.6);
            let px = ex + Math.cos(a0) * start;
            let py = ey + Math.sin(a0) * start * 0.94;
            const segs = 5;
            ctx.beginPath();
            ctx.moveTo(px, py);
            for (let s = 0; s < segs; s++) {
              const ang = a0 + Math.PI + (hash(i * 13 + s) - 0.5) * 1.5;
              const len = rr * (0.1 + hash(i * 17 + s) * 0.16) * crackP;
              px += Math.cos(ang) * len;
              py += Math.sin(ang) * len;
              ctx.lineTo(px, py);
            }
            ctx.strokeStyle = `rgba(255,${140 + i * 8},60,${0.35 + 0.55 * crackP})`;
            ctx.lineWidth = Math.max(1, rr * 0.012 * (0.6 + crackP));
            ctx.stroke();
            ctx.strokeStyle = `rgba(255,240,200,${0.5 * crackP})`;
            ctx.lineWidth = Math.max(0.6, rr * 0.004);
            ctx.stroke();
          }
          ctx.globalCompositeOperation = "source-over";
        }

        // terminator: light from the upper left
        const shade = ctx.createLinearGradient(
          ex - rr,
          ey - rr,
          ex + rr * 0.9,
          ey + rr,
        );
        shade.addColorStop(0, "rgba(255,244,224,0.12)");
        shade.addColorStop(0.42, "rgba(0,0,0,0)");
        shade.addColorStop(0.7, "rgba(0,0,0,0.66)");
        shade.addColorStop(1, "rgba(0,0,0,0.93)");
        ctx.beginPath();
        ctx.arc(ex, ey, rr, 0, Math.PI * 2);
        ctx.fillStyle = shade;
        ctx.fill();

        // hot rim as it starts to give way
        ctx.globalCompositeOperation = "lighter";
        ctx.beginPath();
        ctx.arc(ex, ey, rr * 0.995, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255,${170 - 60 * crackP},${110 - 70 * crackP},${0.14 + 0.5 * crackP})`;
        ctx.lineWidth = Math.max(1.2, rr * 0.018);
        ctx.stroke();
        ctx.globalCompositeOperation = "source-over";

        ctx.restore();
      }

      /* ------------------------------------------------------- detonation */

      if (t >= blast) {
        if (!blasted) {
          blasted = true;
          blastAt = t;
          shake = 46;
          for (let i = 0; i < 150; i++) {
            const a = Math.random() * Math.PI * 2;
            const sp = earthR * (0.6 + Math.random() * 2.6);
            debris.push({
              x: ex + Math.cos(a) * earthR * 0.4,
              y: ey + Math.sin(a) * earthR * 0.4,
              vx: Math.cos(a) * sp,
              vy: Math.sin(a) * sp * 0.86,
              rot: Math.random() * Math.PI,
              vr: (Math.random() - 0.5) * 5,
              size: earthR * (0.02 + Math.random() * 0.09),
              hue: 12 + Math.random() * 40,
              life: 5 + Math.random() * 7,
              max: 12,
            });
          }
          for (let i = 0; i < 320; i++) {
            const a = Math.random() * Math.PI * 2;
            const sp = earthR * (1.4 + Math.random() * 5.5);
            sparks.push({
              x: ex,
              y: ey,
              vx: Math.cos(a) * sp,
              vy: Math.sin(a) * sp * 0.85,
              life: 1.4 + Math.random() * 2.8,
              max: 4.2,
              hue: 22 + Math.random() * 46,
              size: 0.8 + Math.random() * 2.6,
            });
          }
        }

        const age = t - blastAt;

        // the flash
        if (age < 0.6) {
          const f = 1 - age / 0.6;
          ctx.globalCompositeOperation = "lighter";
          const fl = ctx.createRadialGradient(ex, ey, 0, ex, ey, scale * 1.1);
          fl.addColorStop(0, `rgba(255,255,255,${f})`);
          fl.addColorStop(0.35, `rgba(255,238,205,${f * 0.85})`);
          fl.addColorStop(1, "rgba(255,150,60,0)");
          ctx.fillStyle = fl;
          ctx.fillRect(0, 0, w, h);
          ctx.globalCompositeOperation = "source-over";
          shake = Math.max(shake, 46 * f);
        }

        // expanding shells
        ctx.globalCompositeOperation = "lighter";
        for (let i = 0; i < 3; i++) {
          const k = clamp01((age - i * 0.12) / 2.4);
          if (k <= 0) continue;
          ctx.beginPath();
          ctx.arc(ex, ey, earthR * (0.5 + easeOut(k) * (2.2 + i * 0.5)), 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(255,${190 - i * 40},${130 - i * 40},${(1 - k) * 0.55})`;
          ctx.lineWidth = Math.max(1, earthR * 0.09 * (1 - k));
          ctx.stroke();
        }
        ctx.globalCompositeOperation = "source-over";

        // glowing core burning out
        if (age < 1.6) {
          const k = 1 - age / 1.6;
          const core = ctx.createRadialGradient(ex, ey, 0, ex, ey, earthR * 0.95);
          core.addColorStop(0, `rgba(255,252,238,${k})`);
          core.addColorStop(0.45, `rgba(255,170,80,${k * 0.8})`);
          core.addColorStop(1, "rgba(120,26,6,0)");
          ctx.fillStyle = core;
          ctx.beginPath();
          ctx.arc(ex, ey, earthR * 0.95, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }

    /* ----------------------------------------------------- debris + embers */

    if (blasted) {
      ctx.globalCompositeOperation = "lighter";
      for (let i = debris.length - 1; i >= 0; i--) {
        const d = debris[i];
        if (!d) continue;
        d.life -= dt;
        if (d.life <= 0) {
          debris.splice(i, 1);
          continue;
        }
        const drag = 1 - 0.55 * dt;
        d.vx *= drag;
        d.vy *= drag;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.rot += d.vr * dt;
        const k = clamp01(d.life / d.max);
        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.rot);
        const heat = Math.pow(k, 0.7);
        ctx.fillStyle = `hsla(${d.hue - 10 * (1 - k)}, ${70 + 30 * heat}%, ${28 + 46 * heat}%, ${0.35 + 0.6 * k})`;
        ctx.beginPath();
        ctx.moveTo(-d.size, -d.size * 0.5);
        ctx.lineTo(d.size * 0.8, -d.size * 0.7);
        ctx.lineTo(d.size, d.size * 0.6);
        ctx.lineTo(-d.size * 0.6, d.size * 0.8);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        if (!s) continue;
        s.life -= dt;
        if (s.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        s.vx *= 1 - 0.9 * dt;
        s.vy = s.vy * (1 - 0.9 * dt) + 26 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const k = clamp01(s.life / s.max);
        ctx.fillStyle = `hsla(${s.hue}, 100%, ${62 + 26 * k}%, ${k * 0.9})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * (0.4 + k), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";
    }

    /* ---------------------------------------------------------------- city */

    if (cityA > 0.01) {
      ctx.save();
      ctx.globalAlpha = cityA;

      const heat = clamp01((t - STRIKES[0]!) / Math.max(0.5, cityEnd - STRIKES[0]!));
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, "#04050d");
      sky.addColorStop(0.5, `hsl(${14 + 8 * heat}, 58%, ${5 + 9 * heat}%)`);
      sky.addColorStop(1, `hsl(${18 + 12 * heat}, 86%, ${8 + 15 * heat}%)`);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // distant fire glow on the horizon
      const hg = ctx.createRadialGradient(cx, h * 0.82, 0, cx, h * 0.82, w * 0.72);
      hg.addColorStop(0, `hsla(${24 + heat * 14}, 100%, 58%, ${0.08 + heat * 0.4})`);
      hg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = hg;
      ctx.fillRect(0, 0, w, h);

      // skyline, slowly pushing in
      const push = 1 + 0.06 * smooth(0, cityEnd, t);
      const skyline = buildCity(w, h);
      ctx.save();
      ctx.translate(cx, h);
      ctx.scale(push, push);
      ctx.translate(-cx, -h);
      ctx.drawImage(skyline, 0, 0, w, h);
      ctx.restore();

      // street haze
      const street = ctx.createLinearGradient(0, h * 0.78, 0, h);
      street.addColorStop(0, "rgba(255,140,50,0)");
      street.addColorStop(1, `rgba(255,${120 + heat * 60},40,${0.1 + heat * 0.3})`);
      ctx.fillStyle = street;
      ctx.fillRect(0, h * 0.78, w, h * 0.22);

      const ground = h * 0.845;
      for (let i = 0; i < STRIKES.length; i++) {
        const s = STRIKES[i]!;
        const mx = w * (0.16 + 0.68 * hash(i * 7.7));
        const age = t - s;
        if (age < 0) {
          // inbound missile streak
          const lead = s - t;
          if (lead < 0.55) {
            const k = 1 - lead / 0.55;
            const y0 = -40;
            const y = y0 + (ground - y0) * k;
            const g = ctx.createLinearGradient(mx - 30, y - 120, mx, y);
            g.addColorStop(0, "rgba(255,190,120,0)");
            g.addColorStop(1, "rgba(255,240,200,0.95)");
            ctx.strokeStyle = g;
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.moveTo(mx - 26, y - 130);
            ctx.lineTo(mx, y);
            ctx.stroke();
          }
          continue;
        }

        if (age < 0.55) {
          const f = 1 - age / 0.55;
          const fl = ctx.createRadialGradient(mx, ground - h * 0.1, 0, mx, ground - h * 0.1, scale * 0.6);
          fl.addColorStop(0, `rgba(255,255,240,${f})`);
          fl.addColorStop(0.3, `rgba(255,210,150,${f * 0.8})`);
          fl.addColorStop(1, "rgba(255,120,30,0)");
          ctx.fillStyle = fl;
          ctx.fillRect(0, 0, w, h);
          shake = Math.max(shake, 20 * f);
        }

        // ground shockwave
        const ringK = clamp01(age / 1.5);
        if (ringK < 1) {
          ctx.beginPath();
          ctx.ellipse(mx, ground, scale * 0.06 + easeOut(ringK) * scale * 0.6, (scale * 0.02 + easeOut(ringK) * scale * 0.16), 0, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(255,${200 - ringK * 90},${140 - ringK * 90},${(1 - ringK) * 0.7})`;
          ctx.lineWidth = Math.max(1, 10 * (1 - ringK));
          ctx.stroke();
        }

        mushroom(ctx, mx, ground, age, 0.85 + hash(i) * 0.5, scale, h);
      }

      ctx.restore();
    }

    /* ------------------------------------------------------------- country */

    if (countryA > 0.01) {
      buildLand(w, h);
      ctx.save();
      ctx.globalAlpha = countryA;

      // pull back: the land shrinks as the camera climbs
      const pull = 1.2 - 0.62 * smooth(cityEnd, countryEnd + 0.5, t);
      ctx.translate(cx, cy);
      ctx.scale(pull, pull);
      ctx.translate(-cx, -cy);

      // ocean
      const sea = ctx.createLinearGradient(0, 0, 0, h);
      sea.addColorStop(0, "#04070f");
      sea.addColorStop(0.55, "#061420");
      sea.addColorStop(1, "#03060c");
      ctx.fillStyle = sea;
      ctx.fillRect(0, 0, w, h);

      // landmass
      ctx.beginPath();
      land.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      const landFill = ctx.createLinearGradient(0, cy - h * 0.35, 0, cy + h * 0.35);
      landFill.addColorStop(0, "#141a18");
      landFill.addColorStop(1, "#0a0d0c");
      ctx.fillStyle = landFill;
      ctx.fill();
      ctx.strokeStyle = "rgba(90,150,190,0.35)";
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // burning country
      const burn = clamp01((t - cityEnd) / Math.max(1, countryEnd - cityEnd));
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < dots.length; i++) {
        const d = dots[i]!;
        const killed = t > cityEnd + d.kill;
        if (!killed) {
          const flick = 0.5 + 0.5 * Math.sin(t * 3 + i);
          ctx.fillStyle = `rgba(255,${210 + flick * 30},160,${0.55 + flick * 0.3})`;
          ctx.beginPath();
          ctx.arc(d.x, d.y, 1.6, 0, Math.PI * 2);
          ctx.fill();
          continue;
        }
        const age = t - (cityEnd + d.kill);
        const g = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, scale * 0.09);
        const heat = clamp01(1 - age / 4);
        g.addColorStop(0, `rgba(255,${170 + heat * 70},${90 + heat * 80},${0.5 + heat * 0.45})`);
        g.addColorStop(0.45, `rgba(255,110,40,${0.24 + heat * 0.2})`);
        g.addColorStop(1, "rgba(120,30,10,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(d.x, d.y, scale * 0.09, 0, Math.PI * 2);
        ctx.fill();

        const ringK = clamp01(age / 1.4);
        if (ringK < 1) {
          ctx.beginPath();
          ctx.arc(d.x, d.y, scale * 0.01 + easeOut(ringK) * scale * 0.16, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(255,${210 - ringK * 100},${150 - ringK * 100},${(1 - ringK) * 0.6})`;
          ctx.lineWidth = Math.max(1, 5 * (1 - ringK));
          ctx.stroke();
        }

        // smoke column drifting up
        for (let s = 0; s < 3; s++) {
          const sy = d.y - age * scale * (0.05 + s * 0.02);
          ctx.beginPath();
          ctx.arc(
            d.x + Math.sin(age * 0.9 + s) * scale * 0.02,
            sy,
            scale * (0.012 + 0.008 * s) * (1 + age * 0.12),
            0,
            Math.PI * 2,
          );
          ctx.fillStyle = `rgba(${60 + s * 12},${52 + s * 10},${48 + s * 8},${0.18 * (1 - clamp01(age / 5))})`;
          ctx.fill();
        }
      }

      // continent-wide fire wash
      const wash = ctx.createRadialGradient(cx, cy, 0, cx, cy, scale * 0.9);
      wash.addColorStop(0, `rgba(255,120,40,${0.05 + burn * 0.16})`);
      wash.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "source-over";

      ctx.restore();
    }

    /* --------------------------------------------------------- pre-blast shake */

    if (t >= crackStart && t < blast) {
      shake = Math.max(shake, 10 * clamp01((t - crackStart) / Math.max(0.4, blast - crackStart)));
    }

    return shake;
  };

  return { draw };
}
