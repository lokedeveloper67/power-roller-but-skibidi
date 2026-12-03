"use client";

import { PowerRoller } from "@/components/PowerRoller";
import { generateSuperpower } from "@/lib/superpower";

export default function RandomPage() {
  return <PowerRoller generate={(luck, force) => generateSuperpower(Math.random, luck, force)} mode="random" label="Random Powers" />;
}
