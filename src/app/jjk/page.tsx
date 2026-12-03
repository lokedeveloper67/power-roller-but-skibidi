"use client";

import { PowerRoller } from "@/components/PowerRoller";
import { JJK_POWERS, makeListGenerator } from "@/lib/anime-powers";

const gen = makeListGenerator(JJK_POWERS);

export default function JjkPage() {
  return <PowerRoller generate={(luck, force) => gen(Math.random, luck, force)} mode="jjk" label="Jujutsu Kaisen" />;
}
