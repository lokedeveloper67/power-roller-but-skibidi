import { RARITY_ORDER } from "./rarity-style";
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

export interface GearBand {
  id: string;
  label: string;
  blurb: string;
  from: number;
  to: number;
}

export const GEAR_BANDS: GearBand[] = [
  { id: "scrap", label: "Scrap", blurb: "Junk you glued together. It still counts.", from: 1, to: 8 },
  { id: "tuned", label: "Tuned", blurb: "Actual luck, barely. The reel starts listening.", from: 9, to: 16 },
  { id: "prime", label: "Prime", blurb: "Craftsmanship. Rare tiers stop hiding.", from: 17, to: 26 },
  { id: "elite", label: "Elite", blurb: "Legendary fuel starts paying for itself.", from: 27, to: 36 },
  { id: "mythic", label: "Mythic", blurb: "Secrets are no longer a rumor.", from: 37, to: 45 },
  { id: "ascendant", label: "Ascendant", blurb: "Transcendent and Beyond come looking for you.", from: 46, to: 53 },
  { id: "apex", label: "Apex", blurb: "Godlike and above. You are the drop table now.", from: 54, to: 60 },
];

export const GEARS: Gear[] = [
  // ── Scrap ──────────────────────────────────────────────────────────────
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
    id: "soggy-mitten",
    tier: 2,
    name: "Soggy Mitten",
    description: "Found in a puddle. Warm, somehow. Slightly lucky.",
    luckMultiplier: 1.14,
    speedBonus: 0,
    recipe: { broken: 4, common: 2 },
  },
  {
    id: "tin-foil-band",
    tier: 3,
    name: "Tin Foil Band",
    description: "Blocks bad vibes and, allegedly, bad rolls.",
    luckMultiplier: 1.18,
    speedBonus: 0.01,
    recipe: { broken: 6, common: 3 },
  },
  {
    id: "rusty-coin",
    tier: 4,
    name: "Rusty Coin Charm",
    description: "A bent penny you found on the sidewalk.",
    luckMultiplier: 1.25,
    speedBonus: 0.05,
    recipe: { common: 5, rare: 1 },
  },
  {
    id: "bottlecap-charm",
    tier: 5,
    name: "Bottlecap Charm",
    description: "Twenty caps strung on fishing line. Dorky. Effective.",
    luckMultiplier: 1.3,
    speedBonus: 0.06,
    recipe: { broken: 8, common: 5 },
  },
  {
    id: "plastic-dice",
    tier: 6,
    name: "Plastic Dice Ring",
    description: "Cheap arcade prize that somehow rolls slightly better.",
    luckMultiplier: 1.45,
    speedBonus: 0.1,
    recipe: { common: 8, rare: 3 },
  },
  {
    id: "rubber-chicken",
    tier: 7,
    name: "Rubber Chicken",
    description: "Squeaks when you spin. The reel respects the squeak.",
    luckMultiplier: 1.52,
    speedBonus: 0.11,
    recipe: { uncommon: 3, common: 6 },
  },
  {
    id: "penny-shoe",
    tier: 8,
    name: "Lucky Penny Shoe",
    description: "One shoe, stuffed with pennies. Do not ask which foot.",
    luckMultiplier: 1.6,
    speedBonus: 0.12,
    recipe: { uncommon: 5, common: 8 },
  },

  // ── Tuned ──────────────────────────────────────────────────────────────
  {
    id: "rabbit-foot",
    tier: 9,
    name: "Lucky Rabbit Foot",
    description: "Classic charm with a faint blue glow.",
    luckMultiplier: 1.75,
    speedBonus: 0.15,
    recipe: { common: 10, rare: 5, legendary: 1 },
  },
  {
    id: "copper-loop",
    tier: 10,
    name: "Copper Loop",
    description: "A plain ring that hums when a rare tier walks past.",
    luckMultiplier: 1.82,
    speedBonus: 0.16,
    recipe: { uncommon: 6, rare: 2 },
  },
  {
    id: "secondhand-scope",
    tier: 11,
    name: "Secondhand Scope",
    description: "Foggy lens. Still spots a Mythic from three streets away.",
    luckMultiplier: 1.9,
    speedBonus: 0.17,
    recipe: { uncommon: 8, rare: 3 },
  },
  {
    id: "pocket-horseshoe",
    tier: 12,
    name: "Pocket Horseshoe",
    description: "Small enough to carry, big enough to tilt the odds.",
    luckMultiplier: 2.0,
    speedBonus: 0.18,
    recipe: { uncommon: 10, rare: 4 },
  },
  {
    id: "cursed-gauntlet",
    tier: 13,
    name: "Cursed Finger Gauntlet",
    description: "Hums with unstable energy every time you press the button.",
    luckMultiplier: 2.1,
    speedBonus: 0.2,
    recipe: { rare: 8, legendary: 3 },
  },
  {
    id: "brass-compass",
    tier: 14,
    name: "Brass Compass",
    description: "The needle never points north. It points at good rolls.",
    luckMultiplier: 2.2,
    speedBonus: 0.21,
    recipe: { rare: 6, uncommon: 8 },
  },
  {
    id: "glass-eye-lens",
    tier: 15,
    name: "Glass Eye Lens",
    description: "You see the drop table slightly before it happens.",
    luckMultiplier: 2.3,
    speedBonus: 0.22,
    recipe: { rare: 8, uncommon: 10 },
  },
  {
    id: "dice-of-fate",
    tier: 16,
    name: "Dice of Fate",
    description: "Loaded. Nobody can prove it. Everybody suspects.",
    luckMultiplier: 2.45,
    speedBonus: 0.24,
    recipe: { rare: 10, epic: 2 },
  },

  // ── Prime ──────────────────────────────────────────────────────────────
  {
    id: "starlight-prism",
    tier: 17,
    name: "Starlight Prism",
    description: "Bends probability like light through glass.",
    luckMultiplier: 2.6,
    speedBonus: 0.28,
    recipe: { rare: 12, legendary: 5, mythic: 1 },
  },
  {
    id: "moonlit-anklet",
    tier: 18,
    name: "Moonlit Anklet",
    description: "Cold silver that only glows on nights you get something good.",
    luckMultiplier: 2.75,
    speedBonus: 0.29,
    recipe: { rare: 12, epic: 4 },
  },
  {
    id: "copper-clockwork",
    tier: 19,
    name: "Copper Clockwork",
    description: "A tiny gear assembly that ticks toward Epic drops.",
    luckMultiplier: 2.9,
    speedBonus: 0.3,
    recipe: { epic: 3, rare: 10 },
  },
  {
    id: "silver-thimble",
    tier: 20,
    name: "Silver Thimble",
    description: "Protects your thumb and your luck. Mostly the luck.",
    luckMultiplier: 3.05,
    speedBonus: 0.31,
    recipe: { epic: 4, rare: 12 },
  },
  {
    id: "chrono-core",
    tier: 21,
    name: "Chrono Overdrive Core",
    description: "Warps the reel speed and pulls rarer tiers closer.",
    luckMultiplier: 3.25,
    speedBonus: 0.35,
    recipe: { legendary: 8, mythic: 2 },
  },
  {
    id: "iron-lodestone",
    tier: 22,
    name: "Iron Lodestone",
    description: "Magnetically rude to anything below Epic.",
    luckMultiplier: 3.45,
    speedBonus: 0.36,
    recipe: { epic: 6, legendary: 2 },
  },
  {
    id: "storm-vial",
    tier: 23,
    name: "Storm Vial",
    description: "Corked lightning. Shake before rolling.",
    luckMultiplier: 3.65,
    speedBonus: 0.37,
    recipe: { epic: 8, legendary: 3 },
  },
  {
    id: "frostbite-ring",
    tier: 24,
    name: "Frostbite Ring",
    description: "So cold it freezes the reel on the good frames.",
    luckMultiplier: 3.85,
    speedBonus: 0.38,
    recipe: { epic: 10, legendary: 4 },
  },
  {
    id: "ember-totem",
    tier: 25,
    name: "Ember Totem",
    description: "Burns hotter for every Legendary you feed it.",
    luckMultiplier: 4.05,
    speedBonus: 0.4,
    recipe: { epic: 12, legendary: 5 },
  },
  {
    id: "voidbreaker",
    tier: 26,
    name: "Voidbreaker Gauntlet",
    description: "Tears open the drop table to drag out Secrets.",
    luckMultiplier: 4.1,
    speedBonus: 0.42,
    recipe: { legendary: 10, mythic: 4, secret: 1 },
  },

  // ── Elite ──────────────────────────────────────────────────────────────
  {
    id: "echo-bell",
    tier: 27,
    name: "Echo Bell",
    description: "Rings once for a Mythic. Twice if you're about to be lucky.",
    luckMultiplier: 4.3,
    speedBonus: 0.43,
    recipe: { legendary: 6, mythic: 1 },
  },
  {
    id: "hollow-mask",
    tier: 28,
    name: "Hollow Mask",
    description: "Nothing behind it. Everything in front of it looks rarer.",
    luckMultiplier: 4.5,
    speedBonus: 0.44,
    recipe: { legendary: 8, mythic: 2 },
  },
  {
    id: "serpent-scale",
    tier: 29,
    name: "Serpent's Scale",
    description: "Shed once a century, and it still remembers being lucky.",
    luckMultiplier: 4.75,
    speedBonus: 0.45,
    recipe: { legendary: 10, mythic: 3 },
  },
  {
    id: "warden-sigil",
    tier: 30,
    name: "Warden's Sigil",
    description: "Old authority. The drop table still answers to it.",
    luckMultiplier: 5.0,
    speedBonus: 0.46,
    recipe: { legendary: 12, mythic: 4 },
  },
  {
    id: "eclipse-singularity",
    tier: 31,
    name: "Eclipse Singularity",
    description: "Gravity itself bends toward the rarest rolls.",
    luckMultiplier: 5.2,
    speedBonus: 0.48,
    recipe: { mythic: 6, secret: 2 },
  },
  {
    id: "dreamcatcher-web",
    tier: 32,
    name: "Dreamcatcher Web",
    description: "Catches the rolls you would have missed while asleep.",
    luckMultiplier: 5.45,
    speedBonus: 0.49,
    recipe: { mythic: 4, legendary: 10 },
  },
  {
    id: "rune-band",
    tier: 33,
    name: "Rune-Etched Band",
    description: "Carved with a word that translates roughly to 'please'.",
    luckMultiplier: 5.7,
    speedBonus: 0.5,
    recipe: { mythic: 5, secret: 1 },
  },
  {
    id: "titan-knuckle",
    tier: 34,
    name: "Titan's Knuckle",
    description: "A knucklebone the size of your fist. Punches through bad luck.",
    luckMultiplier: 5.95,
    speedBonus: 0.51,
    recipe: { mythic: 6, secret: 1 },
  },
  {
    id: "phoenix-feather",
    tier: 35,
    name: "Phoenix Feather",
    description: "Burns up on a terrible roll and comes back better.",
    luckMultiplier: 6.2,
    speedBonus: 0.52,
    recipe: { mythic: 8, secret: 2 },
  },
  {
    id: "abyss-pearl",
    tier: 36,
    name: "Abyss Pearl",
    description: "Formed at the bottom of somewhere. Pulls deep-tier drops up.",
    luckMultiplier: 6.5,
    speedBonus: 0.53,
    recipe: { mythic: 10, secret: 2 },
  },

  // ── Mythic ─────────────────────────────────────────────────────────────
  {
    id: "omnipotent-crown",
    tier: 37,
    name: "Omnipotent Crown",
    description: "The first real crown. Reality bows when you press the button.",
    luckMultiplier: 7.0,
    speedBonus: 0.55,
    recipe: { mythic: 10, secret: 4, transcendent: 1 },
  },
  {
    id: "starforged-pauldron",
    tier: 38,
    name: "Starforged Pauldron",
    description: "Hammered from a fallen star. Still warm.",
    luckMultiplier: 7.5,
    speedBonus: 0.56,
    recipe: { secret: 3, mythic: 12 },
  },
  {
    id: "soul-lantern",
    tier: 39,
    name: "Soul Lantern",
    description: "Lights up when a Secret is one spin away.",
    luckMultiplier: 8.0,
    speedBonus: 0.57,
    recipe: { secret: 4, mythic: 14 },
  },
  {
    id: "gravity-mitt",
    tier: 40,
    name: "Gravity Mitt",
    description: "Catches heavy drops before they fall out of the table.",
    luckMultiplier: 8.5,
    speedBonus: 0.58,
    recipe: { secret: 5, transcendent: 1 },
  },
  {
    id: "mirror-of-odds",
    tier: 41,
    name: "Mirror of Odds",
    description: "Shows the version of you that already got the drop.",
    luckMultiplier: 9.0,
    speedBonus: 0.59,
    recipe: { secret: 6, transcendent: 1 },
  },
  {
    id: "voidbeyond-lens",
    tier: 42,
    name: "Voidbeyond Lens",
    description: "A lens that shows the drop table from the other side of it.",
    luckMultiplier: 9.5,
    speedBonus: 0.6,
    recipe: { mythic: 14, secret: 6, transcendent: 3, beyond: 1 },
  },
  {
    id: "temporal-coil",
    tier: 43,
    name: "Temporal Loop Coil",
    description: "Rolls the same second twice. You keep the better one.",
    luckMultiplier: 10.0,
    speedBonus: 0.61,
    recipe: { secret: 8, transcendent: 2 },
  },
  {
    id: "leviathan-tooth",
    tier: 44,
    name: "Leviathan Tooth",
    description: "Pried out of something that swallowed a luckier person.",
    luckMultiplier: 10.5,
    speedBonus: 0.62,
    recipe: { secret: 10, transcendent: 3 },
  },
  {
    id: "sunken-crown",
    tier: 45,
    name: "Sunken Crown Shard",
    description: "One jagged piece of a crown nobody ever recovered.",
    luckMultiplier: 11.0,
    speedBonus: 0.63,
    recipe: { transcendent: 2, secret: 12 },
  },

  // ── Ascendant ──────────────────────────────────────────────────────────
  {
    id: "helios-filament",
    tier: 46,
    name: "Helios Filament",
    description: "A thread of sunlight pulled taut. It does not snap.",
    luckMultiplier: 11.75,
    speedBonus: 0.64,
    recipe: { transcendent: 3, secret: 12 },
  },
  {
    id: "celestial-gearwheel",
    tier: 47,
    name: "Celestial Gearwheel",
    description: "Turns with the sky. Every tooth is a different fate.",
    luckMultiplier: 12.5,
    speedBonus: 0.65,
    recipe: { transcendent: 4, beyond: 1 },
  },
  {
    id: "oathbreaker-chain",
    tier: 48,
    name: "Oathbreaker Chain",
    description: "You promised you'd stop gambling. It broke that promise for you.",
    luckMultiplier: 13.25,
    speedBonus: 0.655,
    recipe: { transcendent: 5, secret: 14 },
  },
  {
    id: "dawnbringer-gauntlet",
    tier: 49,
    name: "Dawnbringer Gauntlet",
    description: "Worn once a day, at the exact moment the odds reset.",
    luckMultiplier: 13.75,
    speedBonus: 0.658,
    recipe: { transcendent: 6, beyond: 1 },
  },
  {
    id: "godlight-reactor",
    tier: 50,
    name: "Godlight Reactor",
    description: "A core of pure light. The rarest powers cannot hide from it.",
    luckMultiplier: 14.0,
    speedBonus: 0.66,
    recipe: { secret: 8, transcendent: 5, beyond: 2, godlike: 1 },
  },
  {
    id: "worldroot-seed",
    tier: 51,
    name: "Worldroot Seed",
    description: "Plant it and the whole drop table grows heavier.",
    luckMultiplier: 15.5,
    speedBonus: 0.68,
    recipe: { transcendent: 8, beyond: 2, godlike: 1 },
  },
  {
    id: "hollow-star-core",
    tier: 52,
    name: "Hollow Star Core",
    description: "A star with the middle scooped out. The scoop is the luck.",
    luckMultiplier: 17.0,
    speedBonus: 0.7,
    recipe: { transcendent: 10, beyond: 3 },
  },
  {
    id: "seers-third-eye",
    tier: 53,
    name: "Seer's Third Eye",
    description: "It blinks when you are about to get something you can't pronounce.",
    luckMultiplier: 18.5,
    speedBonus: 0.72,
    recipe: { beyond: 2, transcendent: 12 },
  },

  // ── Apex ───────────────────────────────────────────────────────────────
  {
    id: "titanheart-engine",
    tier: 54,
    name: "Titanheart Engine",
    description: "Beats once per spin. Each beat drags Godlike closer.",
    luckMultiplier: 20.0,
    speedBonus: 0.74,
    recipe: { beyond: 3, godlike: 1 },
  },
  {
    id: "unworldly-anchor",
    tier: 55,
    name: "Unworldly Anchor",
    description: "Holds you in place while reality argues about your luck.",
    luckMultiplier: 22.5,
    speedBonus: 0.76,
    recipe: { beyond: 4, godlike: 1 },
  },
  {
    id: "cataclysm-die",
    tier: 56,
    name: "Cataclysm Die",
    description: "Roll it and a continent of the drop table rearranges itself.",
    luckMultiplier: 25.0,
    speedBonus: 0.78,
    recipe: { godlike: 2, beyond: 5 },
  },
  {
    id: "cosmic-thread",
    tier: 57,
    name: "Cosmic Thread",
    description: "The string the universe is actually hanging from.",
    luckMultiplier: 28.0,
    speedBonus: 0.8,
    recipe: { godlike: 3, unworldly: 1 },
  },
  {
    id: "howling-singularity",
    tier: 58,
    name: "Howling Singularity",
    description: "It screams the odds at you. Sometimes they change.",
    luckMultiplier: 32.0,
    speedBonus: 0.82,
    recipe: { unworldly: 2, cataclysmic: 1, cosmic: 1 },
  },
  {
    id: "halo-of-the-holy",
    tier: 59,
    name: "Halo of the Holy",
    description: "Not crafted so much as permitted. Something said yes.",
    luckMultiplier: 36.0,
    speedBonus: 0.84,
    recipe: { cosmic: 1, cataclysmic: 2, unworldly: 2 },
  },
  {
    id: "throne-of-answers",
    tier: 60,
    name: "Throne of Answers",
    description: "The last gear. Sit in it and the drop table asks you what you want.",
    luckMultiplier: 40.0,
    speedBonus: 0.85,
    recipe: { holy: 1, cosmic: 2, cataclysmic: 3 },
  },
];

const STORAGE_KEY = "superpower-gears-v1";

export interface GearState {
  stash: RarityCounts;
  crafted: string[];
  equippedId: string | null;
}

const EMPTY_STASH: RarityCounts = {
  broken: 0,
  common: 0,
  uncommon: 0,
  rare: 0,
  epic: 0,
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
  holy: 0,
  divine: 0,
  eternal: 0,
  infinity: 0,
  oblivion: 0,
  singularity: 0,
};

/** Seed initial crafting stash from powers already unlocked in the Book. */
function seedStashFromBook(): RarityCounts {
  const stash: RarityCounts = { ...EMPTY_STASH };
  const modes: Mode[] = ["random", "jjk", "mha", "onepiece", "aot", "demon-slayer", "naruto", "dragonball", "chainsaw-man", "hunter", "bleach"];
  const rarities: Rarity[] = RARITY_ORDER;
  for (const mode of modes) {
    const unlocked = getCollection(mode);
    if (unlocked.size === 0) continue;
    const list = MODE_LISTS[mode].list;
    for (const r of rarities) {
      for (const [name] of list[r] ?? []) {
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
