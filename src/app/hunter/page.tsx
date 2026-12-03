"use client";

import { PowerRoller } from "@/components/PowerRoller";
import { HUNTER_POWERS, makeListGenerator } from "@/lib/anime-powers";

const gen = makeListGenerator(HUNTER_POWERS);

export default function Page() {
  return <PowerRoller generate={(luck, force) => gen(Math.random, luck, force)} mode="hunter" label="Hunter x Hunter" />;
}
