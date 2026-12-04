import type { Rarity } from "./superpower";

/** Text colour class for each rarity tier. */
export const RARITY_CLASS: Record<Rarity, string> = {
  broken: "text-rarity-broken",
  common: "text-rarity-common",
  uncommon: "text-rarity-uncommon",
  rare: "text-rarity-rare",
  epic: "text-rarity-epic",
  legendary: "text-rarity-legendary",
  mythic: "text-rarity-mythic",
  secret: "text-rarity-secret",
  transcendent: "text-rarity-transcendent",
  beyond: "text-rarity-beyond",
  godlike: "text-rarity-godlike",
  unworldly: "text-rarity-unworldly",
  cataclysmic: "text-rarity-cataclysmic",
  cosmic: "text-rarity-cosmic",
  how: "text-rarity-how",
  holy: "text-rarity-holy",
};

/** Display order, weakest first, rarest last. */
export const RARITY_ORDER: Rarity[] = [
  "broken",
  "common",
  "uncommon",
  "rare",
  "epic",
  "legendary",
  "mythic",
  "secret",
  "transcendent",
  "beyond",
  "godlike",
  "unworldly",
  "cataclysmic",
  "cosmic",
  "how",
  "holy",
];
