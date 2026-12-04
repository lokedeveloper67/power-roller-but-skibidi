import type { Rarity } from "./superpower";

export type AdminSettings = {
  /** Multiplier applied to Rare+ drop weights. */
  luckMultiplier: number;
  /** Weather preset id (see WEATHER_LIST). */
  weather: string;
  /** Temporary event granting extra luck. */
  event: string;
  /** Spin speed multiplier: 0.5 = slow motion, 4 = four times faster. */
  rollSpeed: number;
  /** Guarantee the next roll lands on this rarity ("none" disables it). */
  forceRarity: string;
  /** Keep the roller spinning automatically. */
  autoRoll: boolean;
  /** Force the dark palette on top of the current weather. */
  darkMode: boolean;
  /** Constant screen rumble intensity, 0-3. */
  shake: number;
};

export const DEFAULT_SETTINGS: AdminSettings = {
  luckMultiplier: 1,
  weather: "Clear",
  event: "None",
  rollSpeed: 1,
  forceRarity: "none",
  autoRoll: false,
  darkMode: false,
  shake: 0,
};

/**
 * Which surface an admin change is written to.
 * - `global`: stored on the server, applies to every visitor.
 * - `personal`: stored in this browser only, applies to the admin.
 */
export type AdminScope = "global" | "personal";

const PERSONAL_KEY = "power-roller-admin-personal-v1";

/** Fired whenever settings change so every page can react instantly. */
export const ADMIN_SETTINGS_CHANGED = "admin-settings-changed";

/** Personal overrides applied on top of the global settings for this browser only. */
export function getPersonalSettings(): Partial<AdminSettings> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(localStorage.getItem(PERSONAL_KEY) || "{}") as Partial<AdminSettings>;
  } catch {
    return {};
  }
}

export function setPersonalSettings(patch: Partial<AdminSettings>) {
  if (typeof window === "undefined") return;
  const next = { ...getPersonalSettings(), ...patch };
  localStorage.setItem(PERSONAL_KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(ADMIN_SETTINGS_CHANGED));
}

export function clearPersonalSettings() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(PERSONAL_KEY);
  window.dispatchEvent(new Event(ADMIN_SETTINGS_CHANGED));
}

/** Global settings fetched from the server, merged with personal overrides. */
export function mergeSettings(global: AdminSettings, personal: Partial<AdminSettings>): AdminSettings {
  return { ...global, ...personal };
}

/** Every weather preset the admin panel can apply. */
export const WEATHER_LIST = [
  "Clear",
  "Rain",
  "Snow",
  "Storm",
  "Fog",
  "Cosmic",
  "Neon",
  "Sunset",
  "Aurora",
  "Lava",
  "Underwater",
  "Sakura",
  "Matrix",
  "Synthwave",
  "Blood Moon",
  "VHS",
] as const;

/** Slug used for the CSS class of a weather preset. */
export function weatherSlug(weather: string): string {
  return `weather-${weather.toLowerCase().replace(/\s+/g, "-")}`;
}

/**
 * Background tint classes for each weather option.
 * The first class carries the palette, the second one the animated effect.
 */
export const WEATHER_CLASS: Record<string, string> = {
  Clear: "",
  Rain: "admin-weather admin-weather-rain",
  Snow: "admin-weather admin-weather-snow",
  Storm: "admin-weather admin-weather-storm",
  Fog: "admin-weather admin-weather-fog",
  Cosmic: "admin-weather admin-weather-cosmic",
  Neon: "admin-weather admin-weather-neon",
  Sunset: "admin-weather admin-weather-sunset",
  Aurora: "admin-weather admin-weather-aurora",
  Lava: "admin-weather admin-weather-lava",
  Underwater: "admin-weather admin-weather-underwater",
  Sakura: "admin-weather admin-weather-sakura",
  Matrix: "admin-weather admin-weather-matrix",
  Synthwave: "admin-weather admin-weather-synthwave",
  "Blood Moon": "admin-weather admin-weather-bloodmoon",
  VHS: "admin-weather admin-weather-vhs",
};

/** Events that grant a temporary luck multiplier while the roller is open. */
export const EVENT_LUCK: Record<string, number> = {
  None: 1,
  "Aura Rush": 2,
  "Anime Festival": 3,
  "Lucky Hour": 5,
  Jackpot: 25,
  Chaos: 0.5,
  "Dead Heat": 0.1,
};

/** Events that only make sense as a global event (they hit every visitor). */
export const EVENT_LIST = Object.keys(EVENT_LUCK);

/** Luck multipliers offered in the admin panel. */
export const LUCK_LIST = [
  1, 2, 5, 10, 25, 50, 100, 250, 500,
  1000, 2500, 5000, 10000, 20000, 50000, 100000,
];

/** Highest luck multiplier the admin panel and the server allow. */
export const MAX_LUCK_MULTIPLIER = 100000;

/** Spin speed multipliers offered in the admin panel. */
export const SPEED_LIST = [0.25, 0.5, 1, 2, 4, 8];

/** Rarities the admin can force the next roll to land on. */
export const FORCE_LIST: { id: string; label: string }[] = [
  { id: "none", label: "None (random)" },
  { id: "common", label: "Common" },
  { id: "rare", label: "Rare" },
  { id: "legendary", label: "Epic" },
  { id: "mythic", label: "Mythic" },
  { id: "secret", label: "Secret" },
  { id: "transcendent", label: "Transcendent" },
  { id: "beyond", label: "Beyond" },
  { id: "godlike", label: "Godlike" },
  { id: "unworldly", label: "Unworldly" },
  { id: "cataclysmic", label: "Cataclysmic" },
  { id: "cosmic", label: "Cosmic" },
  { id: "how", label: "How" },
  { id: "holy", label: "Holy" },
  { id: "divine", label: "Divine (1 in 5M)" },
  { id: "eternal", label: "Eternal (1 in 10M)" },
  { id: "infinity", label: "Infinity (1 in 100M)" },
  { id: "oblivion", label: "Oblivion (1 in 500M)" },
  { id: "singularity", label: "Singularity (1 in 1B)" },
];

export function isRarityId(value: string): value is Rarity {
  return FORCE_LIST.some((f) => f.id === value) && value !== "none";
}
