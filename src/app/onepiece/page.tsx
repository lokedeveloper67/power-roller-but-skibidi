"use client";

import { PowerRoller } from "@/components/PowerRoller";
import { ONE_PIECE_POWERS, makeListGenerator } from "@/lib/anime-powers";

const gen = makeListGenerator(ONE_PIECE_POWERS);

export default function OnePiecePage() {
  return <PowerRoller generate={(luck, force) => gen(Math.random, luck, force)} mode="onepiece" label="One Piece" />;
}
