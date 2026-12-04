"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getCollection, MODE_LISTS, type Mode } from "@/lib/collection";
import { RARITY_LABEL, type Rarity } from "@/lib/superpower";
import { RARITY_CLASS, RARITY_ORDER } from "@/lib/rarity-style";

const RARITIES = RARITY_ORDER;
const MODES: Mode[] = [
  "random",
  "jjk",
  "mha",
  "onepiece",
  "aot",
  "demon-slayer",
  "naruto",
  "dragonball",
  "chainsaw-man",
  "hunter",
  "bleach",
];

export default function Book() {
  const [mode, setMode] = useState<Mode>("random");
  const [unlocked, setUnlocked] = useState<Set<string>>(new Set());

  useEffect(() => {
    setUnlocked(getCollection(mode));
  }, [mode]);

  const { list } = MODE_LISTS[mode];
  // The final How tier is fully hidden until its power is actually collected.
  const visibleRarities = RARITIES.filter((r) => r !== "how" || (list.how ?? []).some(([name]) => unlocked.has(name)));
  const total = visibleRarities.reduce((n, r) => n + (list[r] ?? []).length, 0);
  const found = visibleRarities.reduce((n, r) => n + (list[r] ?? []).filter(([name]) => unlocked.has(name)).length, 0);

  return (
    <main className="mx-auto min-h-screen max-w-3xl bg-background px-6 py-6">
      <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">
        ← Menu
      </Link>
      <h1 className="mt-8 text-center text-3xl font-bold tracking-tight text-foreground">Power Book</h1>
      <p className="mt-2 text-center text-sm text-muted-foreground">
        {found} / {total} found
      </p>

      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {MODES.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={m === mode ? "book-tab book-tab-active" : "book-tab"}
          >
            {MODE_LISTS[m].label}
          </button>
        ))}
      </div>

      <div className="mt-10 space-y-10 pb-16">
        {visibleRarities.map((r) => (
          <section key={r}>
            <h2 className={`text-xs font-semibold uppercase tracking-[0.25em] ${RARITY_CLASS[r]}`}>
              {RARITY_LABEL[r]}
            </h2>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {(list[r] ?? []).map(([name, description]) =>
                unlocked.has(name) ? (
                  <li key={name} className="book-card">
                    <p className={`font-semibold ${RARITY_CLASS[r]}`}>{name}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{description}</p>
                  </li>
                ) : (
                  <li key={name} className="book-card book-card-locked">
                    <p className="font-semibold">???</p>
                    <p className="mt-1 text-sm">Not rolled yet</p>
                  </li>
                ),
              )}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
