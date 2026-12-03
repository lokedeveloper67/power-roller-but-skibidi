"use client";

import { useEffect, useState } from "react";
import { NewTierCutscene } from "@/components/NewTierCutscene";
import type { Superpower } from "@/lib/superpower";

const MOCKS: Record<string, Superpower> = {
  unworldly: {
    rarity: "unworldly",
    name: "Singularity Grasp",
    description: "You hold the edge of a dying star and it holds you back.",
    key: "singularity-grasp",
  },
  cataclysmic: {
    rarity: "cataclysmic",
    name: "Final Rupture",
    description: "The ground answers to you now, and it is furious.",
    key: "final-rupture",
  },
  cosmic: {
    rarity: "cosmic",
    name: "Galactic Ascension",
    description: "The sky is a floor you have already left behind.",
    key: "galactic-ascension",
  },
  how: {
    rarity: "how",
    name: "Impossible Question",
    description: "There is no explanation. There is only the result.",
    key: "impossible-question",
  },
};

export default function CutscenePreview() {
  const [tier, setTier] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("tier");
    setTier(requested && MOCKS[requested] ? requested : "unworldly");
  }, []);

  if (!tier) return null;
  if (done) return <main style={{ padding: 40 }}>preview finished</main>;

  const power = MOCKS[tier];
  if (!power) return null;

  return (
    <NewTierCutscene
      key={tier}
      power={power}
      odds="1 in 20,000"
      onDone={() => setDone(true)}
    />
  );
}
