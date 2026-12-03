"use client";

import { PowerRoller } from "@/components/PowerRoller";
import { NARUTO_POWERS, makeListGenerator } from "@/lib/anime-powers";

const gen = makeListGenerator(NARUTO_POWERS);

export default function Page() {
  return <PowerRoller generate={(luck, force) => gen(Math.random, luck, force)} mode="naruto" label="Naruto" />;
}
