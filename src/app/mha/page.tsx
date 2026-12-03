"use client";

import { PowerRoller } from "@/components/PowerRoller";
import { MHA_POWERS, makeListGenerator } from "@/lib/anime-powers";

const gen = makeListGenerator(MHA_POWERS);

export default function MhaPage() {
  return <PowerRoller generate={(luck, force) => gen(Math.random, luck, force)} mode="mha" label="My Hero Academia" />;
}
