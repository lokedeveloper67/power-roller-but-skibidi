import type { Rarity } from "./superpower";

/** Text colour class for each rarity tier. */
export const RARITY_CLASS: Record<Rarity, string> = {
  common: "text-rarity-common",
  rare: "text-rarity-rare",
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
};

/** Display order, rarest last. */
export const RARITY_ORDER: Rarity[] = [
  "common",
  "rare",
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
];
