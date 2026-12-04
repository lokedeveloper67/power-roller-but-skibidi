"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  canCraftGear,
  craftGear,
  equipGear,
  formatLuckBonus,
  GEARS,
  GEAR_BANDS,
  readGearState,
  type GearState,
} from "@/lib/gears";
import { RARITY_LABEL, type Rarity } from "@/lib/superpower";
import { RARITY_CLASS, RARITY_ORDER } from "@/lib/rarity-style";

const RARITIES = RARITY_ORDER;

export default function GearsPage() {
  const [state, setState] = useState<GearState | null>(null);

  useEffect(() => {
    setState(readGearState());
  }, []);

  const equipped = state?.equippedId ? GEARS.find((g) => g.id === state.equippedId) ?? null : null;
  const craftedCount = state?.crafted.length ?? 0;

  const handleCraft = (id: string) => {
    const next = craftGear(id);
    if (next) setState(next);
  };

  const handleEquip = (id: string) => {
    const next = equipGear(state?.equippedId === id ? null : id);
    setState(next);
  };

  return (
    <main className="mx-auto min-h-screen max-w-3xl bg-background px-6 py-6">
      <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">
        ← Menu
      </Link>
      <h1 className="mt-8 text-center text-3xl font-bold tracking-tight text-foreground">Gears</h1>
      <p className="mt-2 text-center text-sm text-muted-foreground">
        {equipped
          ? `Equipped: ${equipped.name} (${formatLuckBonus(equipped.luckMultiplier)}${equipped.speedBonus > 0 ? ` · ${Math.round(equipped.speedBonus * 100)}% faster spin` : ""})`
          : "Craft gears with powers you've rolled to boost your luck and spin speed."}
      </p>
      <p className="mt-1 text-center text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
        Crafted {craftedCount} / {GEARS.length}
      </p>

      {state && (
        <div className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-2 border-y border-border py-3 text-xs">
          {RARITIES.map((r) => (
            <span key={r} className="font-medium">
              <span className={RARITY_CLASS[r]}>{RARITY_LABEL[r]}:</span>{" "}
              <span className="text-foreground">{state.stash[r]}</span>
            </span>
          ))}
        </div>
      )}

      <div className="mt-8 space-y-10 pb-16">
        {GEAR_BANDS.map((band) => {
          const bandGears = GEARS.filter((g) => g.tier >= band.from && g.tier <= band.to);
          const bandCrafted = bandGears.filter((g) => state?.crafted.includes(g.id)).length;

          return (
            <section key={band.id}>
              <div className="border-b border-border pb-2">
                <h2 className="text-sm font-bold uppercase tracking-[0.25em] text-foreground">
                  {band.label}{" "}
                  <span className="font-medium normal-case tracking-normal text-muted-foreground">
                    · Tiers {band.from}–{band.to} · {bandCrafted}/{bandGears.length}
                  </span>
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">{band.blurb}</p>
              </div>

              <ul className="mt-4 space-y-3">
                {bandGears.map((gear) => {
                  const isCrafted = state?.crafted.includes(gear.id) ?? false;
                  const isEquipped = state?.equippedId === gear.id;
                  const craftable = state ? canCraftGear(gear, state) : false;
                  const recipeEntries = Object.entries(gear.recipe) as [Rarity, number][];

                  return (
                    <li key={gear.id} className={isEquipped ? "gear-card gear-card-equipped" : "gear-card"}>
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                            Tier {gear.tier} · {formatLuckBonus(gear.luckMultiplier)}
                            {gear.speedBonus > 0 ? ` · ${Math.round(gear.speedBonus * 100)}% faster spin` : ""}
                          </p>
                          <h3 className="mt-1 text-lg font-bold text-foreground">{gear.name}</h3>
                          <p className="mt-0.5 text-sm text-muted-foreground">{gear.description}</p>
                          {!isCrafted && (
                            <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                              {recipeEntries.map(([r, needed]) => {
                                const have = state?.stash[r] ?? 0;
                                return (
                                  <span
                                    key={r}
                                    className={have >= needed ? "font-medium text-foreground" : "text-muted-foreground"}
                                  >
                                    <span className={RARITY_CLASS[r]}>{RARITY_LABEL[r]}</span> {have}/{needed}
                                  </span>
                                );
                              })}
                            </p>
                          )}
                        </div>
                        <div className="shrink-0">
                          {isCrafted ? (
                            <button
                              type="button"
                              onClick={() => handleEquip(gear.id)}
                              className={isEquipped ? "gear-btn gear-btn-equipped" : "gear-btn"}
                            >
                              {isEquipped ? "Equipped" : "Equip"}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={!craftable}
                              onClick={() => handleCraft(gear.id)}
                              className="gear-btn gear-btn-craft"
                            >
                              Craft
                            </button>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </main>
  );
}
