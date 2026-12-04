import { useCallback, useEffect, useRef, useState } from "react";
import { RARITY_LABEL, type Rarity, type Superpower } from "@/lib/superpower";
import { MODE_LISTS, type Mode } from "@/lib/collection";
import { playTick, playTranscendent, TRANSCENDENT_TIMELINE as T } from "@/lib/sound";

type Stage = "intro" | "warp" | "pixel" | "implode" | "reveal";

const CLIMB: Rarity[] = ["common", "rare", "legendary", "mythic", "secret", "transcendent", "beyond", "godlike"];
const CLIMB_CLASS: Record<string, string> = {
  common: "tc-cycle-common",
  rare: "tc-cycle-rare",
  legendary: "tc-cycle-legendary",
  mythic: "tc-cycle-mythic",
  secret: "tc-cycle-secret",
  transcendent: "tc-cycle-transcendent",
  beyond: "tc-cycle-beyond",
  godlike: "tc-cycle-godlike",
};
const GLYPHS = "█▓▒░#@%&$?!*<>/\\";
const TITLES: Partial<Record<Rarity, string>> = {
  transcendent: "TRANSCENDENT",
  beyond: "BEYOND",
  godlike: "GODLIKE",
};

interface Star { x: number; y: number; z: number; hue: number }
interface Cell { x: number; y: number; th: number; hue: number; flick: number }
interface Spark { x: number; y: number; vx: number; vy: number; life: number; max: number; hue: number; size: number }

const ease = (k: number) => 1 - Math.pow(1 - k, 3);
const clamp = (v: number) => Math.min(1, Math.max(0, v));

export function TranscendentCutscene({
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
  const TITLE = TITLES[power.rarity] ?? "TRANSCENDENT";
  const [stage, setStage] = useState<Stage>("intro");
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
    stopSound.current = playTranscendent();
    const timers: number[] = [];
    const at = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
    at(T.warp * 1000, () => setStage("warp"));
    at(T.pixel * 1000, () => setStage("pixel"));
    at(T.implode * 1000, () => setStage("implode"));
    at(T.boom * 1000, () => setStage("reveal"));
    at(T.continue * 1000, () => setCanContinue(true));
    at(T.end * 1000, finish);

    // Names climb through every rarity, speeding up as the warp builds.
    const list = MODE_LISTS[mode].list;
    const warpMs = (T.pixel - T.warp) * 1000;
    let elapsed = 0;
    let delay = 210;
    while (elapsed + delay < warpMs) {
      elapsed += delay;
      const progress = elapsed / warpMs;
      const rarity = CLIMB[Math.min(CLIMB.length - 1, Math.floor(progress * CLIMB.length))] ?? "common";
      const pool = list[rarity] ?? list.common ?? [];
      const entry = pool[Math.floor(Math.random() * pool.length)];
      const idx = progress;
      at(T.warp * 1000 + elapsed, () => {
        setCycle({ name: entry?.[0] ?? "???", rarity });
        playTick(1 - idx);
      });
      delay = Math.max(45, delay * 0.9);
    }

    // Scrambled glyphs during the pixel storm.
    const scrambleId = window.setInterval(() => {
      setScramble(
        Array.from({ length: TITLE.length }, () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)]).join(""),
      );
    }, 55);
    at(T.boom * 1000, () => window.clearInterval(scrambleId));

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

  // Canvas: starfield warp → pixel storm → implosion → detonation with god rays.
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    let dpr = 1;
    let cells: Cell[] = [];
    let cellSize = 0;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cellSize = Math.ceil(Math.max(w, h) / 26);
      cells = [];
      for (let y = 0; y < h + cellSize; y += cellSize)
        for (let x = 0; x < w + cellSize; x += cellSize)
          cells.push({ x, y, th: Math.random(), hue: Math.random() * 360, flick: Math.random() * 10 });
    };
    resize();
    window.addEventListener("resize", resize);

    const newStar = (z: number): Star => ({ x: Math.random() * 2 - 1, y: Math.random() * 2 - 1, z, hue: Math.random() * 360 });
    const stars = Array.from({ length: 750 }, () => newStar(0.05 + Math.random() * 0.95));
    const sparks: Spark[] = [];
    const embers: Spark[] = [];
    const orbit = Array.from({ length: 90 }, (_, i) => ({ a: (i / 90) * Math.PI * 2, r: 0.85 + Math.random() * 0.3, hue: Math.random() * 360 }));
    let exploded = false;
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
      let shake = 0;

      if (t < T.boom) {
        // ---- Starfield (intro + warp + under the pixel storm) ----
        const p = clamp((t - T.warp) / (T.pixel - T.warp));
        const speed = t < T.warp ? 0.06 : 0.1 + Math.pow(p, 2.2) * 3.4;
        ctx.globalCompositeOperation = "source-over";
        ctx.fillStyle = `rgba(3, 2, 12, ${t < T.warp ? 0.5 : 0.28})`;
        ctx.fillRect(0, 0, w, h);
        ctx.globalCompositeOperation = "lighter";
        const scale = Math.min(w, h) * 0.55;
        for (const s of stars) {
          const pz = s.z;
          s.z -= speed * dt;
          if (s.z <= 0.03) {
            Object.assign(s, newStar(1));
            continue;
          }
          const sx = cx + (s.x / s.z) * scale;
          const sy = cy + (s.y / s.z) * scale;
          const px = cx + (s.x / pz) * scale;
          const py = cy + (s.y / pz) * scale;
          const hue = (s.hue * 0.4 + t * 120) % 360;
          const light = 70 + p * 25;
          ctx.strokeStyle = `hsla(${hue}, 100%, ${light}%, ${Math.min(1, (1 - s.z) * 1.4)})`;
          ctx.lineWidth = (1 - s.z) * 3.2 + 0.4;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(sx, sy);
          ctx.stroke();
        }
        // Core light pulling everything in.
        if (t >= T.warp) {
          const coreR = R * (0.04 + p * 0.4);
          const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR);
          g.addColorStop(0, `rgba(255,255,255,${0.35 + p * 0.6})`);
          g.addColorStop(0.35, `hsla(${(t * 140) % 360}, 100%, 65%, ${0.25 + p * 0.35})`);
          g.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);
          shake = p * 9;
        }

        // ---- Pixel storm ----
        if (t >= T.pixel && t < T.implode) {
          const q = (t - T.pixel) / (T.implode - T.pixel);
          ctx.globalCompositeOperation = "source-over";
          for (const c of cells) {
            if (c.th > q * 1.5) continue;
            const l = 50 + 28 * Math.sin(t * 22 + c.flick);
            ctx.fillStyle = `hsla(${(c.hue + t * 260) % 360}, 95%, ${l}%, ${0.55 + 0.4 * q})`;
            ctx.fillRect(c.x + 1, c.y + 1, cellSize - 2, cellSize - 2);
          }
          // Glitch slices: copy horizontal bands of the canvas sideways.
          for (let i = 0; i < 7; i++) {
            const sy = Math.random() * h;
            const sh = 6 + Math.random() * 46;
            const off = (Math.random() - 0.5) * 120 * q;
            ctx.drawImage(canvas, 0, sy * dpr, w * dpr, sh * dpr, off, sy, w, sh);
          }
          shake = 6 + q * 10;
        }

        // ---- Implosion ----
        if (t >= T.implode) {
          const k = clamp((t - T.implode) / (T.boom - T.implode - 0.1));
          const e = k * k * k;
          ctx.globalCompositeOperation = "source-over";
          ctx.fillStyle = "rgba(2, 1, 8, 0.6)";
          ctx.fillRect(0, 0, w, h);
          ctx.globalCompositeOperation = "lighter";
          for (const c of cells) {
            const x = c.x + (cx - c.x) * e;
            const y = c.y + (cy - c.y) * e;
            const sz = cellSize * (1 - e) * 0.9;
            if (sz < 0.5) continue;
            ctx.fillStyle = `hsla(${(c.hue + t * 300) % 360}, 100%, 60%, 0.8)`;
            ctx.fillRect(x - sz / 2, y - sz / 2, sz, sz);
          }
          const dot = 3 + e * 26 + Math.sin(t * 60) * 2;
          const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, dot * 4);
          g.addColorStop(0, "rgba(255,255,255,1)");
          g.addColorStop(0.3, "rgba(255,255,255,0.8)");
          g.addColorStop(1, "rgba(255,255,255,0)");
          ctx.fillStyle = g;
          ctx.fillRect(cx - dot * 4, cy - dot * 4, dot * 8, dot * 8);
          shake = k < 0.85 ? 4 + k * 12 : 0;
        }
      } else {
        // ---- Detonation + reveal ----
        const a = t - T.boom;
        if (!exploded) {
          exploded = true;
          for (let i = 0; i < 520; i++) {
            const ang = Math.random() * Math.PI * 2;
            const sp = 200 + Math.random() * 1500;
            const life = 1.2 + Math.random() * 2.2;
            sparks.push({ x: cx, y: cy, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life, max: life, hue: Math.random() * 360, size: 1 + Math.random() * 3.5 });
          }
        }
        ctx.globalCompositeOperation = "source-over";
        const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
        bg.addColorStop(0, "hsl(268, 70%, 16%)");
        bg.addColorStop(0.55, "hsl(250, 75%, 6%)");
        bg.addColorStop(1, "hsl(240, 80%, 2%)");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        ctx.globalCompositeOperation = "lighter";
        // Nebula clouds orbiting the centre.
        [190, 300, 45].forEach((hue, i) => {
          const ang = t * 0.15 + (i * Math.PI * 2) / 3;
          const nx = cx + Math.cos(ang) * R * 0.28;
          const ny = cy + Math.sin(ang) * R * 0.18;
          const g = ctx.createRadialGradient(nx, ny, 0, nx, ny, R * 0.7);
          g.addColorStop(0, `hsla(${(hue + t * 20) % 360}, 100%, 55%, 0.22)`);
          g.addColorStop(1, "hsla(0,0%,0%,0)");
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, w, h);
        });

        // God rays: one white set and one prismatic set, counter-rotating.
        const rayIn = clamp(a / 0.6);
        const drawRays = (count: number, rot: number, len: number, alpha: number, prism: boolean) => {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(rot);
          for (let i = 0; i < count; i++) {
            ctx.rotate((Math.PI * 2) / count);
            const spread = len * (0.05 + 0.035 * Math.sin(t * 2 + i * 1.7));
            const g = ctx.createLinearGradient(0, 0, len, 0);
            const col = prism ? `hsla(${(i * 37 + t * 60) % 360}, 100%, 70%,` : "hsla(0, 0%, 100%,";
            g.addColorStop(0, `${col} ${alpha * rayIn})`);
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
        drawRays(18, t * 0.22, R * 1.25, 0.22, false);
        drawRays(12, -t * 0.15, R * 1.1, 0.16, true);

        // Shockwave rings.
        [0, 0.18, 0.42, 0.8].forEach((delay, i) => {
          const age = a - delay;
          if (age <= 0 || age > 1.8) return;
          const k = age / 1.8;
          ctx.strokeStyle = `hsla(${(i * 80 + t * 90) % 360}, 100%, ${i === 0 ? 100 : 75}%, ${1 - k})`;
          ctx.lineWidth = 34 * (1 - k) + 1;
          ctx.beginPath();
          ctx.arc(cx, cy, ease(k) * R * 1.3, 0, Math.PI * 2);
          ctx.stroke();
        });

        // Halo behind the name.
        const haloR = Math.min(w, h) * (0.42 + 0.03 * Math.sin(t * 2.4));
        const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, haloR);
        halo.addColorStop(0, "rgba(255,255,255,0.22)");
        halo.addColorStop(0.5, `hsla(${(t * 50) % 360}, 100%, 70%, 0.12)`);
        halo.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = halo;
        ctx.fillRect(0, 0, w, h);

        // Orbiting ring of light.
        const rx = Math.min(w * 0.46, h * 0.75);
        const ry = rx * 0.22;
        const tilt = -0.18;
        for (const o of orbit) {
          const ang = o.a + t * 0.9;
          const depth = (Math.sin(ang) + 1) / 2;
          const ox = Math.cos(ang) * rx * o.r;
          const oy = Math.sin(ang) * ry * o.r;
          const x = cx + ox * Math.cos(tilt) - oy * Math.sin(tilt);
          const y = cy + ox * Math.sin(tilt) + oy * Math.cos(tilt);
          ctx.fillStyle = `hsla(${(o.hue + t * 80) % 360}, 100%, 75%, ${(0.25 + depth * 0.75) * rayIn})`;
          ctx.beginPath();
          ctx.arc(x, y, 0.8 + depth * 2.6, 0, Math.PI * 2);
          ctx.fill();
        }

        // Explosion sparks with drag.
        for (let i = sparks.length - 1; i >= 0; i--) {
          const s = sparks[i];
          if (!s) continue;
          s.life -= dt;
          if (s.life <= 0) {
            sparks.splice(i, 1);
            continue;
          }
          const drag = 1 - 1.7 * dt;
          s.vx *= drag;
          s.vy = s.vy * drag + 40 * dt;
          const ox = s.x;
          const oy = s.y;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          ctx.strokeStyle = `hsla(${(s.hue + t * 100) % 360}, 100%, 72%, ${s.life / s.max})`;
          ctx.lineWidth = s.size;
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.lineTo(s.x, s.y);
          ctx.stroke();
        }

        // Rising embers forever.
        const spawn = Math.floor(70 * dt + Math.random());
        for (let i = 0; i < spawn; i++) {
          const life = 2.5 + Math.random() * 3;
          embers.push({ x: Math.random() * w, y: h + 10, vx: 0, vy: -(40 + Math.random() * 110), life, max: life, hue: Math.random() * 360, size: 0.8 + Math.random() * 2.4 });
        }
        for (let i = embers.length - 1; i >= 0; i--) {
          const e = embers[i];
          if (!e) continue;
          e.life -= dt;
          if (e.life <= 0) {
            embers.splice(i, 1);
            continue;
          }
          e.y += e.vy * dt;
          e.x += Math.sin(t * 1.5 + e.hue) * 18 * dt;
          const fade = Math.min(1, e.life / e.max * 2);
          ctx.fillStyle = `hsla(${(e.hue + t * 40) % 360}, 100%, 78%, ${fade * 0.85})`;
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.size, 0, Math.PI * 2);
          ctx.fill();
        }

        shake = a < 1 ? 22 * Math.pow(1 - a, 2) : 0;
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
      className="tc-root"
      role="dialog"
      aria-modal="true"
      aria-label={`Transcendent power: ${power.name}`}
      onClick={() => canContinue && finish()}
    >
      <div ref={shakeRef} className="tc-stage">
        <canvas ref={canvasRef} className="tc-canvas" aria-hidden />
        <div className="tc-vignette" aria-hidden />

        {stage === "intro" && (
          <div className="tc-center">
            <div className="tc-stars" aria-hidden>
              {T.stars.map((d, i) => (
                <span key={i} className={`tc-star tc-star-${i}`} style={{ animationDelay: `${d}s` }}>
                  ★
                </span>
              ))}
            </div>
          </div>
        )}

        {stage === "warp" && cycle && (
          <div className="tc-center">
            <p key={cycle.name} className={`tc-cycle ${CLIMB_CLASS[cycle.rarity] ?? ""}`}>
              <span className="tc-cycle-label">{RARITY_LABEL[cycle.rarity]}</span>
              <span className="tc-cycle-name">{cycle.name}</span>
            </p>
          </div>
        )}

        {stage === "pixel" && (
          <div className="tc-center">
            <p className="tc-scramble" data-text={scramble}>
              {scramble}
            </p>
          </div>
        )}

        {stage === "reveal" && (
          <>
            <div className="tc-flash" aria-hidden />
            <div className="tc-center tc-reveal">
              <p className="tc-title" aria-label={TITLE}>
                {TITLE.split("").map((ch, i) => (
                  <span key={i} style={{ animationDelay: `${0.25 + i * 0.07}s` }}>
                    {ch}
                  </span>
                ))}
              </p>
              <h2 className="tc-name">{power.name}</h2>
              <p className="tc-desc">{power.description}</p>
              <p className="tc-odds">{odds}</p>
              {canContinue && <p className="tc-continue">Click anywhere to continue</p>}
            </div>
          </>
        )}
      </div>

      {!canContinue && (
        <button
          type="button"
          className="tc-skip"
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
