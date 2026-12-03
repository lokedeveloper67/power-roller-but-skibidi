"use client";

import { PowerRoller } from "@/components/PowerRoller";
import { AOT_POWERS, makeListGenerator } from "@/lib/anime-powers";

const gen = makeListGenerator(AOT_POWERS);

export default function Page() {
  return <PowerRoller generate={(luck, force) => gen(Math.random, luck, force)} mode="aot" label="Attack on Titan" />;
}
