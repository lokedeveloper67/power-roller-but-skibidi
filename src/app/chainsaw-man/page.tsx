"use client";

import { PowerRoller } from "@/components/PowerRoller";
import { CHAINSAW_MAN_POWERS, makeListGenerator } from "@/lib/anime-powers";

const gen = makeListGenerator(CHAINSAW_MAN_POWERS);

export default function Page() {
  return <PowerRoller generate={(luck, force) => gen(Math.random, luck, force)} mode="chainsaw-man" label="Chainsaw Man" />;
}
