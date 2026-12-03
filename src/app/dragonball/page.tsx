"use client";

import { PowerRoller } from "@/components/PowerRoller";
import { DRAGONBALL_POWERS, makeListGenerator } from "@/lib/anime-powers";

const gen = makeListGenerator(DRAGONBALL_POWERS);

export default function Page() {
  return <PowerRoller generate={(luck, force) => gen(Math.random, luck, force)} mode="dragonball" label="Dragon Ball" />;
}
