"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { NewTierCutscene } from "@/components/NewTierCutscene";
import {
  FUSION_AURAS,
  FUSION_BY_ID,
  FUSION_REQUIRED,
  addFusedAura,
  auraAsPower,
  fusionHasCutscene,
  fusionQuality,
  getFusedAuras,
  getFusionOdds,
  qualityLabel,
  rollFusion,
  type FusedRecord,
  type FusionAura,
  type FusionOdd,
} from "@/lib/fusion";
import {
  INVENTORY_CHANGED,
  getInventory,
  removeInventoryPowers,
  type OwnedPower,
} from "@/lib/inventory";
import { RARITY_CLASS, RARITY_ORDER } from "@/lib/rarity-style";
import { RARITY_LABEL, type Rarity } from "@/lib/superpower";

type Phase = "idle" | "fusing" | "reveal";

export default function FusePage() {
  const [inventory, setInventory] = useState<OwnedPower[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [phase, setPhase] = useState<Phase>("idle");
  const [result, setResult] = useState<FusionAura | null>(null);
  const [resultOdds, setResultOdds] = useState<FusionOdd[]>([]);
  const [cutscene, setCutscene] = useState<FusionAura | null>(null);
  const [fused, setFused] = useState<FusedRecord[]>([]);
  const [notice, setNotice] = useState("");
  const timer = useRef<number | null>(null);

  const sync = useCallback(() => {
    const items = getInventory();
    setInventory(items);
    setFused(getFusedAuras());
    setSelected((current) => current.filter((id) => items.some((item) => item.id === id)));
  }, []);

  useEffect(() => {
    sync();
    window.addEventListener(INVENTORY_CHANGED, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(INVENTORY_CHANGED, sync);
      window.removeEventListener("storage", sync);
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [sync]);

  const chosen = useMemo(
    () => selected.map((id) => inventory.find((item) => item.id === id)).filter((item): item is OwnedPower => !!item),
    [selected, inventory],
  );

  const rarities = useMemo(() => chosen.map((item) => item.rarity), [chosen]);
  const ready = chosen.length === FUSION_REQUIRED;
  const odds = useMemo(() => getFusionOdds(rarities), [rarities]);
  const quality = Math.round(fusionQuality(rarities) * 100);

  const toggle = (id: string) => {
    if (phase !== "idle") return;
    setNotice("");
    setSelected((current) => {
      if (current.includes(id)) return current.filter((value) => value !== id);
      if (current.length >= FUSION_REQUIRED) {
        setNotice("All 4 slots are full — remove one first.");
        return current;
      }
      return [...current, id];
    });
  };

  const autoFill = () => {
    if (phase !== "idle") return;
    const best = [...inventory]
      .sort((a, b) => RARITY_ORDER.indexOf(b.rarity) - RARITY_ORDER.indexOf(a.rarity) || b.at - a.at)
      .slice(0, FUSION_REQUIRED)
      .map((item) => item.id);
    setSelected(best);
    setNotice("");
  };

  const fuse = () => {
    if (!ready || phase !== "idle") return;
    const inputs: Rarity[] = chosen.map((item) => item.rarity);
    const ids = chosen.map((item) => item.id);
    const table = getFusionOdds(inputs);
    const rolled = rollFusion(inputs);
    setNotice("");
    setPhase("fusing");
    setResultOdds(table);
    timer.current = window.setTimeout(() => {
      removeInventoryPowers(ids);
      addFusedAura(rolled.id, inputs);
      setResult(rolled);
      setFused(getFusedAuras());
      if (fusionHasCutscene(rolled)) setCutscene(rolled);
      else setPhase("reveal");
    }, 1900);
  };

  const closeReveal = () => {
    setPhase("idle");
    setResult(null);
    setResultOdds([]);
    setSelected([]);
  };

  const endCutscene = () => {
    setCutscene(null);
    setPhase("reveal");
  };

  const hitChance = result ? resultOdds.find((odd) => odd.aura.id === result.id)?.chance ?? 0 : 0;

  return (
    <main className="mx-auto min-h-screen max-w-3xl bg-background px-6 py-6">
      <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">
        ← Menu
      </Link>

      <h1 className="mt-6 text-center text-3xl font-bold tracking-tight text-foreground">🔮 Fuse Machine</h1>
      <p className="mt-2 text-center text-sm text-muted-foreground">
        Burn {FUSION_REQUIRED} powers into one fuse-only aura. Stronger fuel, stronger odds.
      </p>

      {/* Slots */}
      <section className="mt-6">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Fusion chamber</h2>
          <div className="flex gap-2 text-xs">
            <button
              type="button"
              onClick={autoFill}
              disabled={inventory.length === 0 || phase !== "idle"}
              className="rounded border border-border px-2 py-1 text-muted-foreground hover:text-foreground disabled:opacity-40"
            >
              Best 4
            </button>
            <button
              type="button"
              onClick={() => {
                setSelected([]);
                setNotice("");
              }}
              disabled={selected.length === 0 || phase !== "idle"}
              className="rounded border border-border px-2 py-1 text-muted-foreground hover:text-foreground disabled:opacity-40"
            >
              Clear
            </button>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {Array.from({ length: FUSION_REQUIRED }).map((_, index) => {
            const item = chosen[index];
            return (
              <div
                key={index}
                className={`flex min-h-24 flex-col justify-between rounded-lg border p-2 text-left ${
                  item ? "border-border bg-muted/40" : "border-dashed border-border/70"
                }`}
              >
                {item ? (
                  <>
                    <span className={`text-[10px] font-semibold uppercase tracking-wide ${RARITY_CLASS[item.rarity]}`}>
                      {RARITY_LABEL[item.rarity]}
                    </span>
                    <span className="text-xs font-medium leading-tight text-foreground">{item.name}</span>
                    <button
                      type="button"
                      onClick={() => toggle(item.id)}
                      disabled={phase !== "idle"}
                      className="self-start text-[10px] text-muted-foreground hover:text-foreground disabled:opacity-40"
                    >
                      ✕ remove
                    </button>
                  </>
                ) : (
                  <span className="m-auto text-xs text-muted-foreground">Empty slot</span>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-3">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              Fuel: <span className="text-foreground">{ready ? qualityLabel(rarities) : "—"}</span>
            </span>
            <span>{quality}%</span>
          </div>
          <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-power transition-[width] duration-300"
              style={{ width: `${quality}%` }}
            />
          </div>
        </div>
      </section>

      {/* Odds */}
      <section className="mt-6 rounded-lg border border-border p-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Fusion odds {ready ? "" : `(fill all ${FUSION_REQUIRED} slots)`}
        </h2>
        <ul className="mt-2 space-y-1.5">
          {odds.map((odd) => {
            const shown = ready ? odd.chance : 0;
            return (
              <li key={odd.aura.id} className="relative overflow-hidden rounded border border-border/60 px-2 py-1.5">
                <div
                  className="absolute inset-y-0 left-0 bg-muted"
                  style={{ width: `${ready ? odd.chance : 0}%` }}
                  aria-hidden
                />
                <div className="relative flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-xs">
                    <span aria-hidden>{odd.aura.sigil}</span>
                    <span className={`font-medium ${RARITY_CLASS[odd.aura.rarity]}`}>{odd.aura.name}</span>
                    <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                      {RARITY_LABEL[odd.aura.rarity]}
                    </span>
                  </span>
                  <span className={`text-xs tabular-nums ${shown > 0 ? "text-foreground" : "text-muted-foreground"}`}>
                    {ready ? `${shown.toFixed(1)}%` : "—"}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
        <button
          type="button"
          onClick={fuse}
          disabled={!ready || phase !== "idle"}
          className="mt-3 w-full rounded-lg border border-power px-4 py-3 text-sm font-semibold text-power transition-colors hover:bg-power/10 disabled:opacity-40"
        >
          {ready ? `Fuse ${FUSION_REQUIRED} powers` : `Select ${FUSION_REQUIRED - chosen.length} more`}
        </button>
        <p className="mt-2 text-center text-[11px] text-muted-foreground">
          Fusing consumes all {FUSION_REQUIRED} powers. Fusion auras can never be rolled.
        </p>
      </section>

      {/* Inventory */}
      <section className="mt-8">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Your powers ({inventory.length})
          </h2>
          <Link href="/random" className="text-xs text-muted-foreground hover:text-foreground">
            Roll more →
          </Link>
        </div>

        {inventory.length === 0 ? (
          <p className="mt-3 rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
            Nothing to fuse yet. Roll some powers first — every roll you land is stored here.
          </p>
        ) : (
          <ul className="mt-3 max-h-80 space-y-1 overflow-y-auto pr-1">
            {inventory.map((item) => {
              const isSelected = selected.includes(item.id);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => toggle(item.id)}
                    disabled={phase !== "idle"}
                    className={`flex w-full items-center justify-between gap-2 rounded border px-2 py-1.5 text-left transition-colors ${
                      isSelected ? "border-power bg-power/10" : "border-border hover:border-power/60"
                    } disabled:opacity-60`}
                  >
                    <span className="min-w-0">
                      <span className={`block truncate text-xs font-medium ${RARITY_CLASS[item.rarity]}`}>{item.name}</span>
                      <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                        {RARITY_LABEL[item.rarity]} · {item.mode}
                      </span>
                    </span>
                    <span className="text-xs text-muted-foreground">{isSelected ? "✓" : "+"}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {notice && <p className="mt-2 text-xs text-power">{notice}</p>}
      </section>

      {/* Fused collection */}
      <section className="mt-8 pb-10">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Fusion auras owned ({fused.length})
        </h2>
        {fused.length === 0 ? (
          <p className="mt-2 text-xs text-muted-foreground">No fusions yet — your first one is one fuse away.</p>
        ) : (
          <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
            {fused.map((record) => {
              const aura = FUSION_BY_ID[record.auraId];
              if (!aura) return null;
              return (
                <li key={record.id} className="flex items-center justify-between rounded border border-border px-2 py-1.5">
                  <span className="flex items-center gap-2 text-xs">
                    <span aria-hidden>{aura.sigil}</span>
                    <span className={`font-medium ${RARITY_CLASS[aura.rarity]}`}>{aura.name}</span>
                  </span>
                  <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                    {RARITY_LABEL[aura.rarity]}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Fusing overlay */}
      {phase === "fusing" && (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-4 bg-background/95">
          <div className="fusion-spinner h-16 w-16 rounded-full border-2 border-border border-t-power" />
          <p className="text-sm font-semibold uppercase tracking-[0.3em] text-power">Fusing</p>
          <p className="text-xs text-muted-foreground">{chosen.map((item) => item.name).join(" + ")}</p>
        </div>
      )}

      {/* Cosmic-tier cutscene, then the reveal card */}
      {cutscene && <NewTierCutscene power={auraAsPower(cutscene)} odds="fusion only" onDone={endCutscene} />}

      {phase === "reveal" && result && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 px-6">
          <div className="w-full max-w-sm rounded-xl border border-border bg-background p-6 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-muted-foreground">Fusion complete</p>
            <div className="mt-4 text-5xl" aria-hidden>
              {result.sigil}
            </div>
            <h2 className={`mt-3 text-2xl font-bold ${RARITY_CLASS[result.rarity]}`}>{result.name}</h2>
            <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">
              {RARITY_LABEL[result.rarity]} · fuse only
            </p>
            <p className="mt-3 text-sm text-muted-foreground">{result.description}</p>
            <p className="mt-3 text-xs text-muted-foreground">
              That outcome had a <span className="text-foreground">{hitChance.toFixed(1)}%</span> chance from your fuel.
            </p>
            <button
              type="button"
              onClick={closeReveal}
              className="mt-5 w-full rounded-lg border border-power px-4 py-2.5 text-sm font-semibold text-power hover:bg-power/10"
            >
              Collect aura
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
