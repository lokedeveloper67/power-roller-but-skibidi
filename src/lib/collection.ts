import {
  AOT_POWERS,
  BLEACH_POWERS,
  CHAINSAW_MAN_POWERS,
  DEMON_SLAYER_POWERS,
  DRAGONBALL_POWERS,
  HUNTER_POWERS,
  JJK_POWERS,
  MHA_POWERS,
  NARUTO_POWERS,
  ONE_PIECE_POWERS,
  type PowerList,
} from "./anime-powers";
import { RANDOM_BASE_POWERS } from "./superpower";

export type Mode = "random" | "jjk" | "mha" | "onepiece" | "aot" | "demon-slayer" | "naruto" | "dragonball" | "chainsaw-man" | "hunter" | "bleach";

export const MODE_LISTS: Record<Mode, { label: string; list: PowerList }> = {
  random: { label: "Random Powers", list: RANDOM_BASE_POWERS },
  jjk: { label: "Jujutsu Kaisen", list: JJK_POWERS },
  mha: { label: "My Hero Academia", list: MHA_POWERS },
  onepiece: { label: "One Piece", list: ONE_PIECE_POWERS },
  aot: { label: "Attack on Titan", list: AOT_POWERS },
  "demon-slayer": { label: "Demon Slayer", list: DEMON_SLAYER_POWERS },
  naruto: { label: "Naruto", list: NARUTO_POWERS },
  dragonball: { label: "Dragon Ball", list: DRAGONBALL_POWERS },
  "chainsaw-man": { label: "Chainsaw Man", list: CHAINSAW_MAN_POWERS },
  hunter: { label: "Hunter x Hunter", list: HUNTER_POWERS },
  bleach: { label: "Bleach", list: BLEACH_POWERS },
};

const STORAGE_KEY = "superpower-book-v1";

type Book = Record<Mode, string[]>;

function readBook(): Book {
  const empty: Book = {
    random: [],
    jjk: [],
    mha: [],
    onepiece: [],
    aot: [],
    "demon-slayer": [],
    naruto: [],
    dragonball: [],
    "chainsaw-man": [],
    hunter: [],
    bleach: [],
  };
  if (typeof window === "undefined") return empty;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? { ...empty, ...(JSON.parse(raw) as Partial<Book>) } : empty;
  } catch {
    return empty;
  }
}

export function getCollection(mode: Mode): Set<string> {
  return new Set(readBook()[mode]);
}

export function addToCollection(mode: Mode, key: string): void {
  if (typeof window === "undefined") return;
  const book = readBook();
  if (!book[mode].includes(key)) book[mode].push(key);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(book));
}
