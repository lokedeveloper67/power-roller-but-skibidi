import { RARITY_ORDER } from "./rarity-style";
import type { Rarity, Superpower } from "./superpower";

/**
 * Fusion-only auras.
 *
 * These never appear in a normal roll: the only way to get one is to burn four
 * owned powers in the Fuse Machine. Each aura has a `center`, the input quality
 * where it peaks, so stronger inputs slide the odds table upward.
 */
export interface FusionAura {
  id: string;
  name: string;
  rarity: Rarity;
  description: string;
  /** Input quality (0..1) where this aura is most likely. */
  center: number;
  /** Relative weight at its peak. */
  base: number;
  sigil: string;
}

export const FUSION_REQUIRED = 4;

export const FUSION_AURAS: FusionAura[] = [
  {
    id: "molten-sigil",
    name: "Molten Sigil",
    rarity: "rare",
    description: "Four small powers welded into one glowing brand that never cools down.",
    center: 0.05,
    base: 1,
    sigil: "🔥",
  },
  {
    id: "tempest-weave",
    name: "Tempest Weave",
    rarity: "legendary",
    description: "Storms braided from four different souls. It hums before every fight.",
    center: 0.25,
    base: 1,
    sigil: "🌪️",
  },
  {
    id: "astral-forge",
    name: "Astral Forge",
    rarity: "mythic",
    description: "A hammer of starlight only you can swing. Everything you strike turns legendary.",
    center: 0.45,
    base: 1,
    sigil: "⚒️",
  },
  {
    id: "void-chimera",
    name: "Void Chimera",
    rarity: "secret",
    description: "The four powers never merged. They hunt as one, inside a hole in the world.",
    center: 0.62,
    base: 1,
    sigil: "🕳️",
  },
  {
    id: "genesis-engine",
    name: "Genesis Engine",
    rarity: "transcendent",
    description: "A small universe spinning in your chest, still being built every second.",
    center: 0.8,
    base: 1,
    sigil: "🌌",
  },
  {
    id: "omega-fusion",
    name: "Omega Fusion",
    rarity: "cosmic",
    description: "Every power you have ever touched, fused into a single impossible law.",
    center: 0.97,
    base: 1,
    sigil: "☄️",
  },
];

export const FUSION_BY_ID: Record<string, FusionAura> = Object.fromEntries(
  FUSION_AURAS.map((aura) => [aura.id, aura]),
);

/**
 * How good the four inputs are, 0 (four commons) .. 1 (four "How").
 * Aura tiers are ranked 0..11, so the average rank is the fusion fuel.
 */
export function fusionQuality(rarities: Rarity[]): number {
  if (rarities.length === 0) return 0;
  const maxRank = RARITY_ORDER.length - 1;
  const sum = rarities.reduce((total, rarity) => {
    const rank = RARITY_ORDER.indexOf(rarity);
    return total + Math.max(0, rank);
  }, 0);
  return Math.min(1, sum / (maxRank * FUSION_REQUIRED));
}

export interface FusionOdd {
  aura: FusionAura;
  /** Percent chance, already normalised to sum to 100. */
  chance: number;
}

/**
 * The live odds table for a set of inputs.
 *
 * Each aura gets a bell curve around its own `center`, so weak inputs pile onto
 * the bottom auras and strong inputs pull the mass to the top. With four "How"
 * powers Omega Fusion lands around 50% while the weakest aura is a rounding
 * error; with four commons it is the other way round.
 */
export function getFusionOdds(rarities: Rarity[]): FusionOdd[] {
  const quality = fusionQuality(rarities);
  const sigma = 0.18;
  const spread = 2 * sigma * sigma;

  const weighted = FUSION_AURAS.map((aura) => {
    const distance = quality - aura.center;
    return { aura, weight: aura.base * Math.exp(-(distance * distance) / spread) };
  });

  const total = weighted.reduce((sum, item) => sum + item.weight, 0);
  return weighted.map((item) => ({
    aura: item.aura,
    chance: total > 0 ? (item.weight / total) * 100 : 0,
  }));
}

/** Rolls one fusion aura using the odds table above. */
export function rollFusion(rarities: Rarity[], rand: () => number = Math.random): FusionAura {
  const odds = getFusionOdds(rarities);
  let roll = rand() * 100;
  for (const odd of odds) {
    if (roll < odd.chance) return odd.aura;
    roll -= odd.chance;
  }
  return odds[odds.length - 1].aura;
}

/** Fusion auras are cutscene-worthy from Transcendent up. */
export function fusionHasCutscene(aura: FusionAura): boolean {
  return aura.rarity === "cosmic" || aura.rarity === "how";
}

export function auraAsPower(aura: FusionAura): Superpower {
  return {
    rarity: aura.rarity,
    name: aura.name,
    description: aura.description,
    key: `fusion:${aura.id}`,
  };
}

/** Human label for the current input quality. */
export function qualityLabel(rarities: Rarity[]): string {
  const quality = fusionQuality(rarities);
  if (quality >= 0.85) return "Impossible fuel";
  if (quality >= 0.65) return "God-tier fuel";
  if (quality >= 0.45) return "Strong fuel";
  if (quality >= 0.25) return "Decent fuel";
  return "Weak fuel";
}

/* ------------------------------------------------------------------ *
 * Fused aura collection (localStorage, per browser like the book)
 * ------------------------------------------------------------------ */

export interface FusedRecord {
  id: string;
  auraId: string;
  at: number;
  /** Rarities of the four powers that were burned. */
  inputs: Rarity[];
}

const FUSED_KEY = "superpower-fusions-v1";

export function getFusedAuras(): FusedRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(FUSED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is FusedRecord =>
        !!item &&
        typeof item === "object" &&
        typeof (item as FusedRecord).id === "string" &&
        typeof (item as FusedRecord).auraId === "string",
    );
  } catch {
    return [];
  }
}

export function addFusedAura(auraId: string, inputs: Rarity[]): FusedRecord {
  const record: FusedRecord = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    auraId,
    at: Date.now(),
    inputs,
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(FUSED_KEY, JSON.stringify([record, ...getFusedAuras()].slice(0, 200)));
    } catch {
      // Non-fatal: the aura is still shown for this session.
    }
  }
  return record;
}
