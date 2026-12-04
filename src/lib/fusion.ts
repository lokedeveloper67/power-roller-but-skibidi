import { makeListGenerator } from "./anime-powers";
import { MODE_LISTS, type Mode } from "./collection";
import { RARITY_ORDER } from "./rarity-style";
import { getEffectiveWeights, type Rarity, type Superpower } from "./superpower";

/**
 * The Fuse Machine.
 *
 * You burn four powers you own — all from the same anime — and it rolls one
 * brand-new power out of that anime's pool at a rolled rarity. The result is a
 * normal power: it lands in the book and in your inventory, and it can be
 * burned again later.
 *
 * The four inputs act as fuel for the rarity table: four commons roll at normal
 * drop rates, while four top-tier powers push the whole table upward.
 */

/** How many powers a single fusion burns. */
export const FUSION_REQUIRED = 4;

/**
 * Four top-tier powers are worth 100x luck on the result table.
 *
 * Luck now climbs towards a per-tier ceiling, so 100x is enough for four
 * "How" powers to reach the best table the game allows — slightly better than
 * maxed gear (40x) — without letting any single fusion hand out the top tiers.
 */
const MAX_FUEL_MULTIPLIER = 100;

const RANK = Object.fromEntries(RARITY_ORDER.map((rarity, index) => [rarity, index])) as Record<Rarity, number>;
const MAX_RANK = RARITY_ORDER.length - 1;

/** How good the fuel is: 0 (four commons) .. 1 (four "How"). */
export function fusionQuality(rarities: Rarity[]): number {
  if (rarities.length === 0) return 0;
  const sum = rarities.reduce((total, rarity) => total + (RANK[rarity] ?? 0), 0);
  return Math.min(1, sum / (MAX_RANK * FUSION_REQUIRED));
}

/** The luck multiplier those inputs are worth on the result table. */
export function fuelMultiplier(rarities: Rarity[]): number {
  return 1 + (MAX_FUEL_MULTIPLIER - 1) * fusionQuality(rarities);
}

export interface FusionOdd {
  rarity: Rarity;
  /** Percent chance of the result landing on this rarity. */
  chance: number;
}

/**
 * The live odds table for a set of inputs.
 *
 * It reuses the normal drop weights, so four commons give the everyday table
 * (common > rare > epic > ... > how). Better fuel multiplies the higher tiers
 * harder, so the same table slides upward as the inputs get rarer.
 */
export function getFusionOdds(rarities: Rarity[]): FusionOdd[] {
  const weights = getEffectiveWeights(fuelMultiplier(rarities));
  return RARITY_ORDER.map((rarity) => ({ rarity, chance: weights[rarity] }));
}

/** Rolls one result rarity using the odds table above. */
export function rollFusionRarity(rarities: Rarity[], rand: () => number = Math.random): Rarity {
  const odds = getFusionOdds(rarities);
  const total = odds.reduce((sum, odd) => sum + odd.chance, 0);
  let roll = rand() * total;
  for (const odd of odds) {
    if (roll < odd.chance) return odd.rarity;
    roll -= odd.chance;
  }
  return odds[odds.length - 1].rarity;
}

/** One generator per anime pool, built on first use. */
const generators = new Map<Mode, ReturnType<typeof makeListGenerator>>();

/** Rolls a real power from `mode`'s pool at exactly `rarity`. */
export function generateFusedPower(mode: Mode, rarity: Rarity, rand: () => number = Math.random): Superpower {
  let generate = generators.get(mode);
  if (!generate) {
    generate = makeListGenerator(MODE_LISTS[mode].list);
    generators.set(mode, generate);
  }
  return generate(rand, 1, rarity);
}

export interface FusionResult {
  mode: Mode;
  rarity: Rarity;
  power: Superpower;
  /** Chance that the fuel gave this rarity. */
  chance: number;
}

/** Full fusion roll: pick the rarity from the table, then pull a real power. */
export function rollFusion(mode: Mode, rarities: Rarity[], rand: () => number = Math.random): FusionResult {
  const rarity = rollFusionRarity(rarities, rand);
  const chance = getFusionOdds(rarities).find((odd) => odd.rarity === rarity)?.chance ?? 0;
  return { mode, rarity, power: generateFusedPower(mode, rarity, rand), chance };
}

/** The anime all four inputs share, or null while they are mixed. */
export function fusionModeLock(modes: Mode[]): Mode | null {
  if (modes.length === 0) return null;
  return modes.every((mode) => mode === modes[0]) ? modes[0] : null;
}

/** Human label for the current fuel. */
export function qualityLabel(rarities: Rarity[]): string {
  const quality = fusionQuality(rarities);
  if (quality >= 0.85) return "Impossible fuel";
  if (quality >= 0.65) return "God-tier fuel";
  if (quality >= 0.45) return "Strong fuel";
  if (quality >= 0.25) return "Decent fuel";
  return "Weak fuel";
}

/* ------------------------------------------------------------------ *
 * Fusion history (localStorage, per browser like the book)
 * ------------------------------------------------------------------ */

export interface FusionRecord {
  id: string;
  mode: Mode;
  rarity: Rarity;
  name: string;
  key: string;
  at: number;
  /** Rarities of the four powers that were burned. */
  inputs: Rarity[];
}

const LOG_KEY = "superpower-fusion-log-v1";

export function getFusionLog(): FusionRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is FusionRecord =>
        !!item &&
        typeof item === "object" &&
        typeof (item as FusionRecord).id === "string" &&
        typeof (item as FusionRecord).name === "string" &&
        typeof (item as FusionRecord).rarity === "string",
    );
  } catch {
    return [];
  }
}

export function addFusionRecord(mode: Mode, power: Superpower, inputs: Rarity[]): FusionRecord {
  const record: FusionRecord = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    mode,
    rarity: power.rarity,
    name: power.name,
    key: power.key,
    at: Date.now(),
    inputs,
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(LOG_KEY, JSON.stringify([record, ...getFusionLog()].slice(0, 200)));
    } catch {
      // Non-fatal: the result is still shown for this session.
    }
  }
  return record;
}
