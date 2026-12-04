"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { NewTierCutscene } from "@/components/NewTierCutscene";
import { MODE_LISTS, addToCollection, type Mode } from "@/lib/collection";
import {
  FUSION_REQUIRED,
  addFusionRecord,
  fuelMultiplier,
  fusionQuality,
  getFusionLog,
  getFusionOdds,
  qualityLabel,
  rollFusion,
  type FusionRecord,
  type FusionResult,
} from "@/lib/fusion";
import {
  INVENTORY_CHANGED,
  addInventoryPower,
  getInventory,
  removeInventoryPowers,
  type OwnedPower,
} from "@/lib/inventory";
import { RARITY_CLASS, RARITY_ORDER } from "@/lib/rarity-style";
import { RARITY_LABEL, type Rarity } from "@/lib/superpower";

type Phase = "idle" | "fusing" | "reveal";

const modeLabel = (mode: Mode) => MODE_LISTS[mode]?.label ?? mode;

export default function FusePage() {
  const [inventory, setInventory] = useState<OwnedPower[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [phase, setPhase] = useState<Phase>("idle");
  const [result, setResult] = useState<FusionResult | null>(null);
  const [cutscene, setCutscene] = useState<FusionResult | null>(null);
  const [log, setLog] = useState<FusionRecord[]>([]);
  const [notice, setNotice] = useState("");
  const timer = useRef<number | null>(null);

  const sync = useCallback(() => {
    const items = getInventory();
    setInventory(items);
    setLog(getFusionLog());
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

  /** Owned powers grouped by anime, best first, biggest group first. */
  const groups = useMemo(() => {
    const map = new Map<Mode, OwnedPower[]>();
    for (const item of inventory) {
      const list = map.get(item.mode);
      if (list) list.push(item);
      else map.set(item.mode, [item]);
    }
    return [...map.entries()]
      .map(([mode, items]) => ({
        mode,
        label: modeLabel(mode),
        items: [...items].sort(
          (a, b) => RARITY_ORDER.indexOf(b.rarity) - RARITY_ORDER.indexOf(a.rarity) || b.at - a.at,
        ),
      }))
      .sort((a, b) => b.items.length - a.items.length || a.label.localeCompare(b.label));
  }, [inventory]);

  const chosen = useMemo(
    () =>
      selected
        .map((id) => inventory.find((item) => item.id === id))
        .filter((item): item is OwnedPower => !!item),
    [selected, inventory],
  );

  const lockedMode = chosen.length > 0 && chosen.every((item) => item.mode === chosen[0].mode) ? chosen[0].mode : null;
  const ready = chosen.length === FUSION_REQUIRED && lockedMode !== null;
  const odds = useMemo(() => getFusionOdds(chosen.map((item) => item.rarity)), [chosen]);
  const quality = Math.round(fusionQuality(chosen.map((item) => item.rarity)) * 100);
  const fuel = fuelMultiplier(chosen.map((item) => item.rarity));

  const toggle = (item: OwnedPower) => {
    if (phase !== "idle") return;
    setNotice("");
    setSelected((current) => {
      if (current.includes(item.id)) return current.filter((value) => value !== item.id);
      const first = current
        .map((id) => inventory.find((entry) => entry.id === id))
        .find((entry): entry is OwnedPower => !!entry);
      if (first && first.mode !== item.mode) {
        setNotice(`All ${FUSION_REQUIRED} powers must be from the same anime — you are fusing ${modeLabel(first.mode)}.`);
        return current;
      }
      if (current.length >= FUSION_REQUIRED) {
        setNotice(`All ${FUSION_REQUIRED} slots are full — remove one first.`);
        return current;
      }
      return [...current, item.id];
    });
  };

  const autoFill = () => {
    if (phase !== "idle") return;
    const group = groups.find((entry) => entry.items.length >= FUSION_REQUIRED);
    if (!group) {
      setNotice(`You need ${FUSION_REQUIRED} powers from one anime before you can fuse.`);
      return;
    }
    setSelected(group.items.slice(0, FUSION_REQUIRED).map((item) => item.id));
    setNotice("");
  };

  const fuse = () => {
    if (!ready || !lockedMode || phase !== "idle") return;
    const mode = lockedMode;
    const ids = chosen.map((item) => item.id);
    const inputs = chosen.map((item) => item.rarity);
    const rolled = rollFusion(mode, inputs);
    setNotice("");
    setPhase("fusing");
    timer.current = window.setTimeout(() => {
      removeInventoryPowers(ids);
      // The new power is a normal roll: it joins the book and your inventory.
      addToCollection(mode, rolled.power.key);
      addInventoryPower(rolled.power, mode);
      addFusionRecord(mode, rolled.power, inputs);
      setLog(getFusionLog());
      setResult(rolled);
      if (rolled.rarity === "cosmic" || rolled.rarity === "how" || rolled.rarity === "holy") setCutscene(rolled);
      else setPhase("reveal");
    }, 1500);
  };

  const closeReveal = () => {
    setPhase("idle");
    setResult(null);
    setSelected([]);
  };

  const endCutscene = () => {
    setCutscene(null);
    setPhase("reveal");
  };

  return (
    <main className="mx-auto min-h-screen max-w-3xl bg-background px-5 py-6 sm:px-6">
      <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">
        ← Menu
      </Link>

      <h1 className="mt-6 text-center text-3xl font-bold tracking-tight text-foreground">🔮 Fuse Machine</h1>
      <p className="mt-2 text-center text-sm text-muted-foreground">
        Burn {FUSION_REQUIRED} powers from one anime and roll a brand-new power from that same anime. It goes
        straight into your book.
      </p>

      {/* Slots */}
      <section className="mt-6">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Fusion chamber</h2>
          <div className="flex gap-2 text-xs">
            <button
              type="button"
              onClick={autoFill}
              disabled={inventory.length < FUSION_REQUIRED || phase !== "idle"}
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

        <p className="mt-2 text-xs text-muted-foreground">
          {lockedMode ? (
            <>
              Locked to <span className="font-semibold text-foreground">{modeLabel(lockedMode)}</span> — all{" "}
              {FUSION_REQUIRED} powers must be the same anime.
            </>
          ) : (
            <>
              Same anime required: 4 My Hero Academia powers fuse, 3 MHA + 1 One Piece does not.
            </>
          )}
        </p>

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
                      onClick={() => toggle(item)}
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
              Fuel: <span className="text-foreground">{ready ? qualityLabel(chosen.map((i) => i.rarity)) : "—"}</span>
            </span>
            <span className="tabular-nums">×{fuel.toFixed(1)} rarity boost</span>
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
          Odds by rarity {ready ? "" : `(fill all ${FUSION_REQUIRED} slots)`}
        </h2>
        <ul className="mt-2 space-y-1">
          {odds.map((odd) => (
            <li key={odd.rarity} className="relative overflow-hidden rounded border border-border/60 px-2 py-1">
              <div
                className="absolute inset-y-0 left-0 bg-muted"
                style={{ width: `${ready ? Math.min(100, odd.chance) : 0}%` }}
                aria-hidden
              />
              <div className="relative flex items-center justify-between gap-2">
                <span className={`text-xs font-medium ${RARITY_CLASS[odd.rarity]}`}>{RARITY_LABEL[odd.rarity]}</span>
                <span className={`text-xs tabular-nums ${ready ? "text-foreground" : "text-muted-foreground"}`}>
                  {ready ? formatChance(odd.chance) : "—"}
                </span>
              </div>
            </li>
          ))}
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
          Fusing burns all {FUSION_REQUIRED} powers. The result is a real power from that anime&apos;s pool — rarer
          fuel shifts the odds upward.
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
          <div className="mt-3 space-y-3">
            {groups.map((group) => {
              const dim = lockedMode !== null && lockedMode !== group.mode;
              return (
                <div key={group.mode} className={dim ? "opacity-50" : ""}>
                  <p className="flex items-baseline justify-between text-[11px] uppercase tracking-wide text-muted-foreground">
                    <span>{group.label}</span>
                    <span className="tabular-nums">{group.items.length}</span>
                  </p>
                  <ul className="mt-1 max-h-52 space-y-1 overflow-y-auto pr-1">
                    {group.items.map((item) => {
                      const isSelected = selected.includes(item.id);
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => toggle(item)}
                            disabled={phase !== "idle"}
                            className={`flex w-full items-center justify-between gap-2 rounded border px-2 py-1.5 text-left transition-colors ${
                              isSelected ? "border-power bg-power/10" : "border-border hover:border-power/60"
                            } disabled:opacity-60`}
                          >
                            <span className="min-w-0">
                              <span className={`block truncate text-xs font-medium ${RARITY_CLASS[item.rarity]}`}>
                                {item.name}
                              </span>
                              <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                                {RARITY_LABEL[item.rarity]}
                              </span>
                            </span>
                            <span className="text-xs text-muted-foreground">{isSelected ? "✓" : "+"}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
        {notice && <p className="mt-2 text-xs text-power">{notice}</p>}
      </section>

      {/* Fusion log */}
      <section className="mt-8 pb-10">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Fused powers ({log.length})
        </h2>
        {log.length === 0 ? (
          <p className="mt-2 text-xs text-muted-foreground">No fusions yet — your first one is one fuse away.</p>
        ) : (
          <ul className="mt-2 space-y-1">
            {log.map((record) => (
              <li key={record.id} className="rounded border border-border px-2 py-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className={`truncate text-xs font-medium ${RARITY_CLASS[record.rarity]}`}>{record.name}</span>
                  <span className="shrink-0 text-[10px] uppercase tracking-wide text-muted-foreground">
                    {RARITY_LABEL[record.rarity]}
                  </span>
                </div>
                <p className="text-[10px] text-muted-foreground">
                  {modeLabel(record.mode)} · from {record.inputs.map((r) => RARITY_LABEL[r]).join(" + ")}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Fusing overlay */}
      {phase === "fusing" && (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-4 bg-background/95 px-6 text-center">
          <div className="h-16 w-16 animate-spin rounded-full border-2 border-border border-t-power" />
          <p className="text-sm font-semibold uppercase tracking-[0.3em] text-power">Fusing</p>
          <p className="text-xs text-muted-foreground">{chosen.map((item) => item.name).join(" + ")}</p>
        </div>
      )}

      {/* Cosmic-tier reveal cutscene */}
      {cutscene && <NewTierCutscene power={cutscene.power} odds="fused" onDone={endCutscene} />}

      {/* Reveal card */}
      {phase === "reveal" && result && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 px-6">
          <div className="w-full max-w-sm rounded-xl border border-border bg-background p-6 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-muted-foreground">Fusion complete</p>
            <h2 className={`mt-3 text-2xl font-bold ${RARITY_CLASS[result.rarity]}`}>{result.power.name}</h2>
            <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-muted-foreground">
              {RARITY_LABEL[result.rarity]} · {modeLabel(result.mode)}
            </p>
            <p className="mt-3 text-sm text-muted-foreground">{result.power.description}</p>
            <p className="mt-3 text-xs text-muted-foreground">
              That rarity had a <span className="text-foreground">{formatChance(result.chance)}</span> chance from your
              fuel.
            </p>
            <p className="mt-1 text-xs text-power">Added to your book and inventory.</p>
            <button
              type="button"
              onClick={closeReveal}
              className="mt-5 w-full rounded-lg border border-power px-4 py-2.5 text-sm font-semibold text-power hover:bg-power/10"
            >
              Collect power
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

/** Keeps the tiny cosmic/how numbers readable. */
function formatChance(chance: number): string {
  if (chance > 0 && chance < 0.01) return `${chance.toFixed(4)}%`;
  if (chance > 0 && chance < 1) return `${chance.toFixed(2)}%`;
  return `${chance.toFixed(1)}%`;
}
