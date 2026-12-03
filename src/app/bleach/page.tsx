"use client";

import { PowerRoller } from "@/components/PowerRoller";
import { BLEACH_POWERS, makeListGenerator } from "@/lib/anime-powers";

const gen = makeListGenerator(BLEACH_POWERS);

export default function BleachPage() {
  return <PowerRoller generate={(luck, force) => gen(Math.random, luck, force)} mode="bleach" label="Bleach" />;
}
