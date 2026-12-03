"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { NewTierCutscene } from "@/components/NewTierCutscene";
import type { Rarity } from "@/lib/superpower";

const TIERS: Rarity[] = ["unworldly", "cataclysmic", "cosmic", "how"];

function Preview() {
  const params = useSearchParams();
  const raw = params.get("tier") ?? "cataclysmic";
  const tier = (TIERS as string[]).includes(raw) ? (raw as Rarity) : "cataclysmic";
  const at = Number(params.get("at") ?? "0");

  return (
    <NewTierCutscene
      power={{
        rarity: tier,
        name: "Singularity Grasp",
        description: "You hold the edge of a dying star and it holds you back.",
        key: "preview",
      }}
      odds="1 in 50,000"
      startAt={Number.isFinite(at) ? at : 0}
      onDone={() => {}}
    />
  );
}

export default function CutscenePreview() {
  return (
    <Suspense fallback={null}>
      <Preview />
    </Suspense>
  );
}
