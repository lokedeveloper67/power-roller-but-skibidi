import type { Mode } from "./collection";
import type { Rarity, Superpower } from "./superpower";

/**
 * Powers you actually own, so the Fuse Machine has something to burn.
 *
 * Every landed roll appends one item here. Kept in localStorage next to the
 * collection book and gears, so it needs no account and works offline.
 */
export interface OwnedPower {
  id: string;
  rarity: Rarity;
  name: string;
  description: string;
  key: string;
  mode: Mode;
  /** ms timestamp of the roll that produced it. */
  at: number;
}

const STORAGE_KEY = "superpower-inventory-v1";
/** Newest 300 rolls are kept; older ones fall off the end. */
const MAX_ITEMS = 300;

/** Fired on window whenever the inventory changes in this tab. */
export const INVENTORY_CHANGED = "superpower-inventory-changed";

function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function read(): OwnedPower[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is OwnedPower =>
        !!item &&
        typeof item === "object" &&
        typeof (item as OwnedPower).id === "string" &&
        typeof (item as OwnedPower).name === "string" &&
        typeof (item as OwnedPower).rarity === "string",
    );
  } catch {
    return [];
  }
}

function write(items: OwnedPower[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_ITEMS)));
  } catch {
    // Storage full or blocked: the roll still works, it just isn't saved.
  }
  window.dispatchEvent(new Event(INVENTORY_CHANGED));
}

/** Newest first. */
export function getInventory(): OwnedPower[] {
  return read();
}

export function addInventoryPower(power: Superpower, mode: Mode): OwnedPower {
  const item: OwnedPower = {
    id: makeId(),
    rarity: power.rarity,
    name: power.name,
    description: power.description,
    key: power.key,
    mode,
    at: Date.now(),
  };
  write([item, ...read()]);
  return item;
}

/** Consumes the given items (the fuse machine burns its inputs). */
export function removeInventoryPowers(ids: string[]): void {
  if (ids.length === 0) return;
  const drop = new Set(ids);
  write(read().filter((item) => !drop.has(item.id)));
}

export function clearInventory(): void {
  write([]);
}
