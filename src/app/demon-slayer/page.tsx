"use client";

import { PowerRoller } from "@/components/PowerRoller";
import { DEMON_SLAYER_POWERS, makeListGenerator } from "@/lib/anime-powers";

const gen = makeListGenerator(DEMON_SLAYER_POWERS);

export default function Page() {
  return <PowerRoller generate={(luck, force) => gen(Math.random, luck, force)} mode="demon-slayer" label="Demon Slayer" />;
}
