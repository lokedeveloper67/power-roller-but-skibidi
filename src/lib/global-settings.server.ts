import { promises as fs } from "node:fs";
import path from "node:path";

/**
 * Server-side store for the *global* admin settings.
 *
 * The values live in a small JSON file inside the project so they survive a
 * dev-server restart and are shared by every visitor, not just the browser
 * that opened the admin panel.
 */

export type LastAnnouncement = {
  id: string;
  text: string;
  owner: string;
  emoji: string;
  sentAt: number;
};

export type GlobalSettings = {
  luckMultiplier: number;
  weather: string;
  event: string;
  rollSpeed: number;
  forceRarity: string;
  autoRoll: boolean;
  darkMode: boolean;
  shake: number;
  /** The most recent broadcast announcement, so late visitors still see it. */
  lastAnnouncement: LastAnnouncement | null;
};

export const DEFAULT_GLOBAL_SETTINGS: GlobalSettings = {
  luckMultiplier: 1,
  weather: "Clear",
  event: "None",
  rollSpeed: 1,
  forceRarity: "none",
  autoRoll: false,
  darkMode: false,
  shake: 0,
  lastAnnouncement: null,
};

const FILE = path.join(process.cwd(), ".data", "global-settings.json");

let cache: GlobalSettings | null = null;

function sanitizeAnnouncement(raw: unknown): LastAnnouncement | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Partial<LastAnnouncement>;
  if (typeof value.text !== "string" || !value.text.trim()) return null;
  return {
    id: typeof value.id === "string" ? value.id : `${Date.now().toString(36)}`,
    text: value.text.slice(0, 300),
    owner: typeof value.owner === "string" && value.owner.trim() ? value.owner.slice(0, 40) : "OWNER",
    emoji: typeof value.emoji === "string" && value.emoji.trim() ? value.emoji.slice(0, 8) : "♚",
    sentAt: typeof value.sentAt === "number" ? value.sentAt : Date.now(),
  };
}

function sanitize(raw: unknown): GlobalSettings {
  const value = (raw ?? {}) as Partial<GlobalSettings>;
  const num = (v: unknown, fallback: number, min: number, max: number) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  };
  return {
    luckMultiplier: num(value.luckMultiplier, 1, 1, 100000),
    weather: typeof value.weather === "string" ? value.weather : "Clear",
    event: typeof value.event === "string" ? value.event : "None",
    rollSpeed: num(value.rollSpeed, 1, 0.25, 8),
    forceRarity: typeof value.forceRarity === "string" ? value.forceRarity : "none",
    autoRoll: Boolean(value.autoRoll),
    darkMode: Boolean(value.darkMode),
    shake: Math.min(3, Math.max(0, num(value.shake, 0, 0, 3))),
    lastAnnouncement: sanitizeAnnouncement(value.lastAnnouncement),
  };
}

export async function readGlobalSettings(): Promise<GlobalSettings> {
  if (cache) return cache;
  try {
    const raw = await fs.readFile(FILE, "utf8");
    cache = sanitize(JSON.parse(raw));
  } catch {
    cache = { ...DEFAULT_GLOBAL_SETTINGS };
  }
  return cache;
}

export async function writeGlobalSettings(next: Partial<GlobalSettings>): Promise<GlobalSettings> {
  const current = await readGlobalSettings();
  const merged = sanitize({ ...current, ...next });
  cache = merged;
  try {
    await fs.mkdir(path.dirname(FILE), { recursive: true });
    await fs.writeFile(FILE, `${JSON.stringify(merged, null, 2)}\n`, "utf8");
  } catch (error) {
    console.error("[global-settings] could not persist settings", error);
  }
  return merged;
}
