import type { Rarity } from "./superpower";
import { MODE_LISTS, getCollection, type Mode } from "./collection";

export type RarityCounts = Record<Rarity, number>;

export interface Gear {
  id: string;
  tier: number;
  name: string;
  description: string;
  /** Luck multiplier applied to Rare+ drop weights (1.1 = +10% luck). */
  luckMultiplier: number;
  /** Fraction of spin time shaved off (0.2 = 20% faster spin). */
  speedBonus: number;
  recipe: Partial<RarityCounts>;
}

export const GEARS: Gear[] = [
  {
    id: "cardboard-glove",
    tier: 1,
    name: "Cardboard Glove",
    description: "Duct-taped together. Barely works, but hey, it's starter luck.",
    luckMultiplier: 1.1,
    speedBonus: 0,
    recipe: { common: 2 },
  },
  {
    id: "rusty-coin",
    tier: 2,
    name: "Rusty Coin Charm",
    description: "A bent penny you found on the sidewalk.",
    luckMultiplier: 1.25,
    speedBonus: 0.05,
    recipe: { common: 5, rare: 1 },
  },
  {
    id: "plastic-dice",
    tier: 3,
    name: "Plastic Dice Ring",
    description: "Cheap arcade prize that somehow rolls slightly better.",
    luckMultiplier: 1.45,
    speedBonus: 0.1,
    recipe: { common: 8, rare: 3 },
  },
  {
    id: "rabbit-foot",
    tier: 4,
    name: "Lucky Rabbit Foot",
    description: "Classic charm with a faint blue glow.",
    luckMultiplier: 1.75,
    speedBonus: 0.15,
    recipe: { common: 10, rare: 5, legendary: 1 },
  },
  {
    id: "cursed-gauntlet",
    tier: 5,
    name: "Cursed Finger Gauntlet",
    description: "Hums with unstable energy every time you press the button.",
    luckMultiplier: 2.1,
    speedBonus: 0.2,
    recipe: { rare: 8, legendary: 3 },
  },
  {
    id: "starlight-prism",
    tier: 6,
    name: "Starlight Prism",
    description: "Bends probability like light through glass.",
    luckMultiplier: 2.6,
    speedBonus: 0.28,
    recipe: { rare: 12, legendary: 5, mythic: 1 },
  },
  {
    id: "chrono-core",
    tier: 7,
    name: "Chrono Overdrive Core",
    description: "Warps the reel speed and pulls rarer tiers closer.",
    luckMultiplier: 3.25,
    speedBonus: 0.35,
    recipe: { legendary: 8, mythic: 2 },
  },
  {
    id: "voidbreaker",
    tier: 8,
    name: "Voidbreaker Gauntlet",
    description: "Tears open the drop table to drag out Secrets.",
    luckMultiplier: 4.1,
    speedBonus: 0.42,
    recipe: { legendary: 10, mythic: 4, secret: 1 },
  },
  {
    id: "eclipse-singularity",
    tier: 9,
    name: "Eclipse Singularity",
    description: "Gravity itself bends toward the rarest rolls.",
    luckMultiplier: 5.2,
    speedBonus: 0.48,
    recipe: { mythic: 6, secret: 2 },
  },
  {
    id: "omnipotent-crown",
    tier: 10,
    name: "Omnipotent Crown",
    description: "The final gear. Reality bows when you press the red button.",
    luckMultiplier: 7.0,
    speedBonus: 0.55,
    recipe: { mythic: 10, secret: 4, transcendent: 1 },
  },
  {
    id: "voidbeyond-lens",
    tier: 11,
    name: "Voidbeyond Lens",
    description: "A lens that shows the drop table from the other side of it.",
    luckMultiplier: 9.5,
    speedBonus: 0.6,
    recipe: { mythic: 14, secret: 6, transcendent: 3, beyond: 1 },
  },
  {
    id: "godlight-reactor",
    tier: 12,
    name: "Godlight Reactor",
    description: "A core of pure light. The rarest powers cannot hide from it.",
    luckMultiplier: 14.0,
    speedBonus: 0.66,
    recipe: { secret: 8, transcendent: 5, beyond: 2, godlike: 1 },
  },
];

const STORAGE_KEY = "superpower-gears-v1";

export interface GearState {
  stash: RarityCounts;
  crafted: string[];
  equippedId: string | null;
}

const EMPTY_STASH: RarityCounts = {
  common: 0,
  rare: 0,
  legendary: 0,
  mythic: 0,
  secret: 0,
  transcendent: 0,
  beyond: 0,
  godlike: 0,
  unworldly: 0,
  cataclysmic: 0,
  cosmic: 0,
  how: 0,
};

/** Seed initial crafting stash from powers already unlocked in the Book. */
function seedStashFromBook(): RarityCounts {
  const stash: RarityCounts = { ...EMPTY_STASH };
  const modes: Mode[] = ["random", "jjk", "mha", "onepiece", "aot", "demon-slayer", "naruto", "dragonball", "chainsaw-man", "hunter", "bleach"];
  const rarities: Rarity[] = ["common", "rare", "legendary", "mythic", "secret", "transcendent", "beyond", "godlike", "unworldly", "cataclysmic", "cosmic", "how"];
  for (const mode of modes) {
    const unlocked = getCollection(mode);
    if (unlocked.size === 0) continue;
    const list = MODE_LISTS[mode].list;
    for (const r of rarities) {
      for (const [name] of list[r]) {
        if (unlocked.has(name)) stash[r] += 1;
      }
    }
  }
  return stash;
}

export function readGearState(): GearState {
  if (typeof window === "undefined") {
    return { stash: { ...EMPTY_STASH }, crafted: [], equippedId: null };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial: GearState = { stash: seedStashFromBook(), crafted: [], equippedId: null };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<GearState>;
    return {
      stash: { ...EMPTY_STASH, ...(parsed.stash ?? {}) },
      crafted: Array.isArray(parsed.crafted) ? parsed.crafted : [],
      equippedId: typeof parsed.equippedId === "string" ? parsed.equippedId : null,
    };
  } catch {
    return { stash: { ...EMPTY_STASH }, crafted: [], equippedId: null };
  }
}

function writeGearState(state: GearState): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function addRolledPower(rarity: Rarity): GearState {
  const state = readGearState();
  state.stash[rarity] = (state.stash[rarity] ?? 0) + 1;
  writeGearState(state);
  return state;
}

export function canCraftGear(gear: Gear, state: GearState): boolean {
  if (state.crafted.includes(gear.id)) return false;
  for (const [rarity, needed] of Object.entries(gear.recipe) as [Rarity, number][]) {
    if ((state.stash[rarity] ?? 0) < needed) return false;
  }
  return true;
}

export function craftGear(gearId: string): GearState | null {
  const gear = GEARS.find((g) => g.id === gearId);
  if (!gear) return null;
  const state = readGearState();
  if (!canCraftGear(gear, state)) return null;
  for (const [rarity, needed] of Object.entries(gear.recipe) as [Rarity, number][]) {
    state.stash[rarity] = (state.stash[rarity] ?? 0) - needed;
  }
  state.crafted.push(gear.id);
  state.equippedId = gear.id;
  writeGearState(state);
  return state;
}

export function equipGear(gearId: string | null): GearState {
  const state = readGearState();
  if (gearId === null || state.crafted.includes(gearId)) {
    state.equippedId = gearId;
    writeGearState(state);
  }
  return state;
}

export function getEquippedGear(): Gear | null {
  const state = readGearState();
  if (!state.equippedId) return null;
  return GEARS.find((g) => g.id === state.equippedId) ?? null;
}

export function formatLuckBonus(luckMultiplier: number): string {
  return `+${Math.round((luckMultiplier - 1) * 100)}% Luck`;
}