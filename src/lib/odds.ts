import { RARITY_WEIGHTS, getEffectiveWeights, type Rarity } from "./superpower";

/**
 * Base "1 in N" chance taken straight from the drop table, ignoring luck.
 * This is the number the game has always printed.
 */
export function baseOneIn(rarity: Rarity): number {
  return 100 / RARITY_WEIGHTS[rarity];
}

/**
 * Real "1 in N" chance for this rarity once the luck multiplier is applied,
 * using the same weights the roller actually draws against.
 */
export function effectiveOneIn(rarity: Rarity, luck: number): number {
  const weight = getEffectiveWeights(luck)[rarity];
  return weight > 0 ? 100 / weight : Infinity;
}

/** Real drop chance in percent, after luck. */
export function dropRatePercent(rarity: Rarity, luck: number): number {
  return getEffectiveWeights(luck)[rarity];
}

/** "1 in 10,000" style text, falling back to a percentage for very common drops. */
export function formatOneIn(oneIn: number): string {
  if (!Number.isFinite(oneIn) || oneIn <= 0) return "—";
  if (oneIn < 10) return `${(100 / oneIn).toFixed(1)}%`;
  return `1 in ${Math.round(oneIn).toLocaleString("en-US")}`;
}

/** Base drop rate text: 0.01%, 2.50%, 34.4% ... */
export function formatDropRate(rarity: Rarity, luck: number): string {
  const pct = dropRatePercent(rarity, luck);
  if (pct >= 1) return `${pct.toFixed(1)}%`;
  if (pct >= 0.01) return `${pct.toFixed(2)}%`;
  return `${pct.toFixed(4)}%`;
}

/**
 * Odds label shown on cutscenes.
 *
 * The base odds are always printed so rare drops still feel rare, and the
 * boosted chance is appended whenever luck is actually changing the outcome —
 * that way a boosted roll never claims a "1 in 10,000" it didn't beat.
 */
export function formatOddsLabel(rarity: Rarity, luck: number, forced = false): string {
  const base = formatOneIn(baseOneIn(rarity));
  if (forced) return `${base} · forced 100%`;
  if (luck <= 1.0001) return base;
  const real = formatOneIn(effectiveOneIn(rarity, luck));
  return `${base} · ${real} with your luck`;
}
