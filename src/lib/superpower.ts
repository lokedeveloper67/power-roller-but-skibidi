export type Rarity =
  | "broken"
  | "common"
  | "uncommon"
  | "rare"
  | "epic"
  | "legendary"
  | "mythic"
  | "secret"
  | "transcendent"
  | "beyond"
  | "godlike"
  | "unworldly"
  | "cataclysmic"
  | "cosmic"
  | "how"
  | "holy"
  | "divine"
  | "eternal"
  | "infinity"
  | "oblivion"
  | "singularity";

export const RARITY_WEIGHTS: Record<Rarity, number> = {
  // Broken and Uncommon sit below Rare; the old "Epic" content now lives in
  // `epic`, and `legendary` is its own tier between Epic and Mythic.
  // Top tiers keep exact base odds: 1 in 20k, 50k, 100k, 1 million, 2.5 million,
  // then the supreme ladder: 5M, 10M, 100M, 500M, 1 billion.
  // The five supreme weights are taken out of Common so the table still sums to 100.
  broken: 10,
  common: 34.3918288,
  uncommon: 20,
  rare: 18,
  epic: 10,
  legendary: 5,
  mythic: 2,
  secret: 0.4,
  transcendent: 0.15,
  beyond: 0.04,
  godlike: 0.01,
  unworldly: 0.005,
  cataclysmic: 0.002,
  cosmic: 0.001,
  how: 0.0001,
  holy: 0.00004,
  divine: 0.00002,
  eternal: 0.00001,
  infinity: 0.000001,
  oblivion: 0.0000002,
  singularity: 0.0000001,
};

export const RARITY_LABEL: Record<Rarity, string> = {
  broken: "Broken",
  common: "Common",
  uncommon: "Uncommon",
  rare: "Rare",
  epic: "Epic",
  legendary: "Legendary",
  mythic: "Mythic",
  secret: "Secret",
  transcendent: "Transcendent",
  beyond: "Beyond",
  godlike: "Godlike",
  unworldly: "Unworldly",
  cataclysmic: "Cataclysmic",
  cosmic: "Cosmic",
  how: "How",
  holy: "Holy",
  divine: "Divine",
  eternal: "Eternal",
  infinity: "Infinity",
  oblivion: "Oblivion",
  singularity: "Singularity",
};

export interface Superpower {
  rarity: Rarity;
  name: string;
  description: string;
  /** Stable id for the collection book (base power name, without random adjective). */
  key: string;
}

type Pool = { adjectives: string[]; powers: [name: string, effect: string][] };

const POOLS: Record<Rarity, Pool> = {
  broken: {
    adjectives: ["Defective", "Cracked", "Melted", "Cursed", "Discount", "Rusty"],
    powers: [
      ["Soggy Toast", "Your toast is somehow always slightly soggy."],
      ["Left Sock Only", "You can only ever find the left sock."],
      ["Static Cling", "Your clothes stick to you with static, permanently."],
      ["Buffering Mind", "Your thoughts arrive a few seconds late."],
      ["Weak Signal", "Wi-Fi drops exactly when you need it most."],
      ["Bad Timing Sneeze", "You sneeze at the worst possible moment, every time."],
      ["Slow Blink", "You can only blink one eye at a time."],
      ["Loose Grip", "Anything you hold slips out of your hand eventually."],
      ["Room Temp Hands", "Your hands are always slightly clammy."],
      ["Mild Itch", "You always get an itch in the exact spot you can't reach."],
    ],
  },
  common: {
    adjectives: ["Minor", "Slight", "Handy", "Casual", "Pocket", "Tiny", "Everyday", "Humble", "Quirky", "Lazy"],
    powers: [
      ["Toast Sense", "You always know when toast is perfectly done."],
      ["Sock Finder", "You can find any lost sock within 10 seconds."],
      ["Plant Whisper", "Houseplants grow slightly faster when you talk to them."],
      ["Echo Voice", "You can make your voice echo in any room."],
      ["Static Touch", "You can shock people with static on command."],
      ["Snack Radar", "You sense the nearest snack within 50 meters."],
      ["Nap Mastery", "You fall asleep instantly, anywhere, anytime."],
      ["Puddle Walk", "Your shoes never get wet, no matter what."],
      ["Perfect Pitch", "You can hum any song exactly in tune."],
      ["Green Light", "Traffic lights turn green as you approach."],
      ["Wi-Fi Sense", "You always know where the strongest signal is."],
      ["Warm Hands", "Your hands stay perfectly warm in any weather."],
      ["Cat Charm", "Every cat you meet wants to be your friend."],
      ["Ice Breath", "You can cool any drink just by blowing on it."],
      ["Key Memory", "You never forget where you put your keys."],
      ["Battery Boost", "Your phone charges twice as fast in your hand."],
      ["Spicy Shield", "No food is ever too spicy for you."],
      ["Night Owl", "You never feel tired staying up late."],
      ["Cloud Shape", "You can make clouds take simple shapes."],
      ["Tangle Free", "Your headphones and cables never get tangled."],
      ["Bug Repel", "Mosquitoes and bugs avoid you completely."],
      ["Quick Math", "You can do any calculation in your head instantly."],
      ["Coin Luck", "You win every coin flip."],
      ["Perfect Parking", "You always park perfectly on the first try."],
      ["Cold Pillow", "Your pillow is always cool on both sides."],
      ["Shower Singer", "Your singing sounds amazing, but only in the shower."],
      ["Rain Nose", "You can smell rain hours before it comes."],
      ["No Brain Freeze", "You never get brain freeze, no matter how fast you eat ice cream."],
      ["Finger Light", "Your fingertip glows like a small flashlight."],
      ["Elevator Call", "Elevators arrive the moment you press the button."],
      ["Firm Grip", "Nothing ever slips out of your hands."],
      ["Bubble Master", "You can blow giant bubbles that never pop by accident."],
      ["Fast Fingers", "You type twice as fast as anyone you know."],
      ["No Hiccups", "You never get the hiccups."],
    ],
  },
  rare: {
    adjectives: ["Swift", "Hidden", "Silver", "Shifting", "Storm", "Phantom", "Lunar", "Crimson", "Arcane", "Iron"],
    powers: [
      ["Wallwalk", "You can walk on walls and ceilings like the floor."],
      ["Shadow Step", "You can teleport between any two shadows you can see."],
      ["Beast Tongue", "You can speak with and understand every animal."],
      ["Iron Skin", "Your skin turns as hard as steel when you clench your fists."],
      ["Frost Grip", "Anything you touch can be frozen solid."],
      ["Mind Echo", "You hear people's thoughts for a few seconds at a time."],
      ["Gravity Hop", "You can jump ten times higher than any human."],
      ["Night Sight", "You see perfectly in complete darkness."],
      ["Water Breath", "You can breathe underwater for as long as you want."],
      ["Super Speed", "You can run as fast as a race car."],
      ["Invisibility", "You can turn completely invisible for 5 minutes."],
      ["Fire Palm", "You can light flames in your hands without getting burned."],
      ["Healing Touch", "You can heal cuts and bruises with a touch."],
      ["Copycat", "You can perfectly copy any skill after seeing it once."],
      ["Magnet Body", "You can pull and push metal objects with your mind."],
      ["Size Shift", "You can shrink to the size of an ant and grow back."],
      ["Danger Sense", "You feel danger seconds before it happens."],
      ["Sound Blast", "Your shout can knock people off their feet."],
      ["Plant Control", "You can make vines and trees move at your command."],
      ["Lie Detector", "You always know when someone is lying."],
      ["Echo Location", "You can see your surroundings with sound, like a bat."],
      ["Spider Silk", "You can shoot strong, sticky webs from your wrists."],
      ["Sand Body", "You can turn your body into sand and reform it."],
      ["Smoke Form", "You can turn into smoke and drift through cracks."],
      ["Light Bend", "You bend light to create illusions around you."],
      ["Wind Dash", "You ride the wind to dash across rooftops."],
      ["Memory Read", "Touch an object to see its last memory."],
      ["Toxin Proof", "No poison or sickness can harm you."],
      ["Rubber Body", "You can stretch your body like rubber."],
      ["Twin Clone", "You can make one copy of yourself for an hour."],
      ["Stone Fist", "Your fists turn to stone and crack through walls."],
    ],
  },
  uncommon: {
    adjectives: ["Sturdy", "Sharp", "Trained", "Reliable", "Street", "Iron"],
    powers: [
      ["Iron Guard", "Your skin hardens just enough to shrug off a real punch."],
      ["Quickstep", "You move one step faster than anyone expects, every time."],
      ["Keen Edge", "Anything you hold finds the weak point in anything else."],
      ["Second Wind", "You never run out of stamina until the fight is already won."],
      ["Hardened Fists", "Years of training live in your knuckles."],
      ["Sharp Instinct", "You feel danger half a second before it lands."],
    ],
  },
  epic: {
    adjectives: ["Golden", "Radiant", "Eternal", "Sovereign", "Solar", "Titan", "Celestial", "Divine", "Ancient"],
    powers: [
      ["Flight", "You can fly faster than the speed of sound."],
      ["Time Pause", "You can freeze time for up to one minute."],
      ["Lightning Core", "You summon and control lightning at will."],
      ["Phoenix Rebirth", "If you ever fall, you rise again in a burst of flame."],
      ["Storm Crown", "You command the weather across an entire city."],
      ["Shapeshift", "You can transform into any creature you have seen."],
      ["Mind Command", "Anyone who hears your voice must obey one command."],
      ["Starforge", "You can forge any object from pure starlight."],
      ["Telekinesis", "You can lift buildings with your mind."],
      ["Future Sight", "You can see 10 minutes into the future."],
      ["Earthshaker", "You can split the ground and raise mountains."],
      ["Teleportation", "You can instantly appear anywhere on Earth."],
      ["Immortal Body", "You never age and heal from any wound."],
      ["Ocean Lord", "You control every drop of water in the sea."],
      ["Dragon Form", "You can turn into a fire-breathing dragon."],
      ["Plasma Burst", "You fire beams of pure plasma from your hands."],
      ["Gravity Well", "You can make anything as heavy or light as you want."],
      ["Lava Heart", "You control lava and walk through fire unharmed."],
      ["Metal Bender", "You can shape any metal with a wave of your hand."],
      ["Aurora Wings", "Glowing wings of light let you fly and shield others."],
      ["Time Rewind", "You can rewind the last 10 seconds."],
      ["Dream Walker", "You can enter and control anyone's dreams."],
    ],
  },
  legendary: {
    adjectives: ["Legendary", "Mythborn", "Radiant", "Eternal", "Sovereign", "Starforged"],
    powers: [
      ["Worldline Shift", "You step between timelines and pick the one you like best."],
      ["Absolute Command", "Once a day, reality itself obeys a single order you speak."],
      ["Phoenix Eternal", "You fall, and come back stronger every single time."],
      ["Thunder Throne", "Storms gather and strike wherever you choose to sit."],
      ["Titan's Grip", "You can lift mountains and throw them across a country."],
      ["Fate Thread", "You can see the fate of anyone you meet, and cut it."],
      ["Sun Core", "You carry a small sun inside your chest."],
      ["Soul Garden", "You can grow new souls and gift them to the dead."],
      ["Time Vault", "You store moments and replay them whenever you want."],
      ["Infinity Blade", "A sword whose edge never actually ends."],
    ],
  },
  mythic: {
    adjectives: ["Primordial", "Infinite", "Void", "Omni", "Cosmic", "Godborn", "Abyssal"],
    powers: [
      ["Reality Weave", "You can rewrite the laws of reality with a thought."],
      ["Time Lord", "You travel freely through all of past and future."],
      ["Universe Reset", "Once a day, you can restart the entire universe."],
      ["Soul Dominion", "You control the souls of every living thing."],
      ["Wish Engine", "Any wish you speak out loud comes true."],
      ["Dimension Breaker", "You can tear open portals to infinite dimensions."],
      ["Fate Rewrite", "You choose how every story, including yours, will end."],
      ["Star Eater", "You can swallow entire stars and gain their power."],
      ["Power Absorption", "You can steal and keep any power you touch."],
      ["Creation", "You can create life and entire worlds from nothing."],
      ["Omnipresence", "You can be everywhere in the universe at once."],
      ["Concept Erase", "You can erase any idea from existence, like gravity or fear."],
      ["Big Bang", "You can ignite a brand new universe from your palm."],
      ["Multiverse Self", "Every version of you across the multiverse fights at your side."],
      ["Absolute Luck", "Everything always goes your way, forever."],
      ["Celestial Sovereign", "A radiant cosmic aura surrounds your every move."],
      ["Starlight Overdrive", "A rare astral aura pulses with impossible energy."],
      ["Eternal Monarch", "A legendary aura of command and mystery."],
    ],
  },
  secret: {
    adjectives: ["Forbidden", "Redacted", "Glitched", "Unknown", "Null", "Hidden"],
    powers: [
      ["Developer Mode", "You can open the settings of reality and change any value."],
      ["The Red Button", "You decide which powers everyone else gets."],
      ["Plot Armor", "Nothing can defeat you until the story is over."],
      ["Fourth Wall Break", "You know you're in a story and can talk to the reader."],
      ["Author's Pen", "Whatever you write down happens."],
      ["Infinite Rerolls", "You can swap your power for any other power, any time."],
      ["Error 404", "You can't be found by anyone or anything, ever."],
    ],
  },
  beyond: {
    adjectives: ["Beyond", "Voidbound", "Nameless", "Unwritten"],
    powers: [
      ["Outside The Story", "You are not part of any narrative, and no rule can bind you."],
      ["Unwritten End", "You can edit the ending of any story, including your own."],
      ["Canon Collapse", "Everything that happened simply never happened, and you remember it."],
      ["Authorial Void", "You erase your own origin and become a blank page."],
    ],
  },
  godlike: {
    adjectives: ["Godlike", "Primordial", "Absolute", "Final"],
    powers: [
      ["The First Word", "The single word that started everything. Speak it and reality rewrites itself."],
      ["Godhand", "You rewrite the laws of the world with a single gesture."],
      ["The Last Author", "You wrote everything. You can unwrite anything."],
    ],
  },
  transcendent: {
    adjectives: ["Transcendent", "Absolute", "Ascended", "Eternal"],
    powers: [
      ["Omnipotence", "You can do literally anything. Every power, everywhere, forever."],
      ["The Final Roll", "You are the one who rolls the dice for the entire universe."],
      ["Beyond Existence", "You exist outside of time, space and every story ever told."],
      ["Solar Seraph", "A brilliant halo and wings of pure cosmic light."],
      ["Void Emperor", "A black-and-violet aura bends the stars around you."],
      ["Infinity", "An aura so rare it seems to distort the roll itself."],
    ],
  },

  unworldly: {
    adjectives: ["Unworldly", "Ethereal", "Unbound"],
    powers: [["Worldbreaker Aura", "A power that feels like it came from somewhere beyond the known world."]],
  },
  cataclysmic: {
    adjectives: ["Cataclysmic", "Apocalyptic", "Ruinous"],
    powers: [["Cataclysm Core", "Your presence carries the force of a cosmic-scale catastrophe."]],
  },
  cosmic: {
    adjectives: ["Cosmic", "Astral", "Galactic"],
    powers: [["Cosmic Infinity", "The stars themselves seem to bend around your impossible power."]],
  },
  how: {
    adjectives: ["How", "???", "Impossible"],
    powers: [["The Impossible Roll", "A one-in-a-million power. Nobody knows how you obtained it."]],
  },
  holy: {
    adjectives: ["Holy", "Sacred", "Seraphic", "Divine"],
    powers: [
      ["Godhead", "You are the source of every power that has ever been rolled."],
      ["The White Throne", "A single judgment from you rewrites the entire drop table."],
      ["Grace", "Nothing cursed, unlucky or evil can exist inside your light."],
    ],
  },
  divine: {
    adjectives: ["Divine", "Ascendant", "Celestial"],
    powers: [
      ["Throne of Five Million", "One roll in five million. The sky opens and a seat is waiting."],
      ["Seraph Engine", "Wings of folded light unfold and rewrite the drop table as they go."],
      ["Judgement Day", "Every power you have ever rolled kneels at the same time."],
    ],
  },
  eternal: {
    adjectives: ["Eternal", "Timeless", "Ageless"],
    powers: [
      ["Eternity Loop", "You exist in every second at once, so the roll never actually ends."],
      ["Clockbreaker", "Time hands you the dice and then stops moving entirely."],
      ["Forever Aura", "An aura that will still be burning after the last star dies."],
    ],
  },
  infinity: {
    adjectives: ["Infinite", "Endless", "Boundless"],
    powers: [
      ["Infinity Spiral", "The roll repeats forever inside your aura and every copy lands here."],
      ["Stairwell", "You climb a staircase of realities, each one rarer than the last."],
      ["One in a Hundred Million", "A power so rare the odds had to invent a new number for it."],
    ],
  },
  oblivion: {
    adjectives: ["Oblivion", "Extinguished", "Unmade"],
    powers: [
      ["Event Horizon", "Light, luck and rarity all fall in and never come back out."],
      ["The Unmaking", "Anything you point at stops having ever existed at all."],
      ["One in Five Hundred Million", "The universe rolled five hundred million times to make you."],
    ],
  },
  singularity: {
    adjectives: ["Singular", "Absolute", "Final"],
    powers: [
      ["Singularity", "One in a billion. The drop table breaks before your name finishes loading."],
      ["Reality Break", "The screen tears open and the roll keeps going inside the gap."],
      ["The Last Rarity", "There is nothing above this. The ladder ends at your feet."],
    ],
  },
};

/**
 * How strongly each tier reacts to the luck multiplier.
 *
 * A flat multiplier (every Rare+ tier × the same number) makes huge luck
 * values pointless: the odds between Rare and Godlike never change, so
 * 100,000× still rolled Rare almost every time. Each tier therefore gets a
 * bigger exponent, which pushes the distribution towards the top tiers as
 * luck grows.
 */
export const RARITY_LUCK_EXPONENT: Record<Rarity, number> = {
  broken: 0,
  common: 0,
  uncommon: 0.2,
  rare: 0.45,
  epic: 0.7,
  legendary: 0.9,
  mythic: 1.1,
  secret: 1.45,
  transcendent: 1.8,
  beyond: 2.15,
  godlike: 2.6,
  unworldly: 2.85,
  cataclysmic: 3.05,
  cosmic: 3.25,
  how: 3.5,
  holy: 3.75,
  divine: 4,
  eternal: 4.2,
  infinity: 4.4,
  oblivion: 4.6,
  singularity: 4.8,
};

/**
 * Upper bound (share of all rolls) for a single tier. Without a cap a huge
 * multiplier would put ~100% of every roll on Godlike, which makes the
 * difference between 20,000× and 100,000× invisible.
 *
 * The cap itself grows with the luck multiplier, so every step up the admin
 * ladder is visibly stronger than the previous one.
 */
export function godlikeShareCap(luckMultiplier = 1): number {
  const mult = Math.max(1, luckMultiplier);
  const progress = Math.min(1, Math.max(0, (Math.log10(mult) - 1) / 4));
  return 0.5 + 0.45 * progress;
}

const pick = <T,>(arr: T[], rand: () => number): T => arr[Math.floor(rand() * arr.length)] as T;

/**
 * Normalized drop percentages (summing to 100) after applying a luck multiplier.
 *
 * The raw distribution comes from the tier weights plus the per-tier luck
 * exponents. Godlike is then capped (the cap itself grows with luck) and the
 * share it gives up is pushed back into the remaining tiers, so every step up
 * the admin ladder produces a clearly different distribution.
 */
export function getEffectiveWeights(luckMultiplier = 1): Record<Rarity, number> {
  const mult = Math.max(1, luckMultiplier);
  const rarities = Object.keys(RARITY_WEIGHTS) as Rarity[];

  const raw = {} as Record<Rarity, number>;
  for (const rarity of rarities) {
    raw[rarity] = RARITY_WEIGHTS[rarity] * Math.pow(mult, RARITY_LUCK_EXPONENT[rarity]);
  }
  const rawTotal = rarities.reduce((sum, r) => sum + raw[r], 0);
  if (rawTotal <= 0) return { ...RARITY_WEIGHTS };

  const shares = {} as Record<Rarity, number>;
  for (const rarity of rarities) {
    shares[rarity] = raw[rarity] / rawTotal;
  }

  const cap = godlikeShareCap(mult);
  if (shares.godlike > cap) {
    const excess = shares.godlike - cap;
    shares.godlike = cap;
    const others = rarities.filter((r) => r !== "godlike");
    const otherTotal = others.reduce((sum, r) => sum + raw[r], 0);
    if (otherTotal > 0) {
      for (const rarity of others) {
        shares[rarity] += (raw[rarity] / otherTotal) * excess;
      }
    }
  }

  const sum = rarities.reduce((a, r) => a + shares[r], 0);
  const out = {} as Record<Rarity, number>;
  for (const rarity of rarities) {
    out[rarity] = sum > 0 ? (shares[rarity] / sum) * 100 : 0;
  }
  return out;
}

export function rollRarity(rand: () => number = Math.random, luckMultiplier = 1): Rarity {
  const weights = luckMultiplier > 1 ? getEffectiveWeights(luckMultiplier) : RARITY_WEIGHTS;
  const total = Object.values(weights).reduce((a, b) => a + b, 0);
  let roll = rand() * total;
  for (const [rarity, weight] of Object.entries(weights) as [Rarity, number][]) {
    if (roll < weight) return rarity;
    roll -= weight;
  }
  return "common";
}

export function generateSuperpower(rand: () => number = Math.random, luckMultiplier = 1, forceRarity?: Rarity): Superpower {
  const rarity = forceRarity ?? rollRarity(rand, luckMultiplier);
  const pool = POOLS[rarity];
  const [noun, effect] = pick(pool.powers, rand);
  return { rarity, name: `${pick(pool.adjectives, rand)} ${noun}`, description: effect, key: noun };
}

/** Base powers per rarity (without adjectives), used by the collection book. */
export const RANDOM_BASE_POWERS = Object.fromEntries(
  (Object.keys(POOLS) as Rarity[]).map((r) => [r, POOLS[r].powers]),
) as Record<Rarity, [name: string, effect: string][]>;
