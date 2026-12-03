/**
 * Transient global announcements.
 *
 * The admin can broadcast a short message to every connected visitor. It is
 * pushed over Server-Sent Events and disappears on its own after a few
 * seconds — nothing is persisted, so late visitors never see stale news.
 *
 * The subscriber registry lives on `globalThis` because Next.js compiles each
 * route into its own bundle in development; without it the sender and the
 * event stream would not share the same module instance.
 */

export type Announcement = {
  id: string;
  text: string;
  owner: string;
  emoji: string;
  sentAt: number;
};

/** How long the toast stays on screen (ms). */
export const ANNOUNCEMENT_TTL = 7000;

type Subscriber = (announcement: Announcement) => void;

type Registry = {
  subscribers: Set<Subscriber>;
};

const registryKey = Symbol.for("superpower.announcements");

function getRegistry(): Registry {
  const g = globalThis as typeof globalThis & { [registryKey]?: Registry };
  let registry = g[registryKey];
  if (!registry) {
    registry = { subscribers: new Set() };
    g[registryKey] = registry;
  }
  return registry;
}

export function subscribe(fn: Subscriber): () => void {
  const { subscribers } = getRegistry();
  subscribers.add(fn);
  return () => subscribers.delete(fn);
}

export function broadcast(announcement: Announcement) {
  const { subscribers } = getRegistry();
  for (const fn of subscribers) {
    try {
      fn(announcement);
    } catch {
      subscribers.delete(fn);
    }
  }
}

export function createAnnouncement(input: {
  text: string;
  owner?: string;
  emoji?: string;
}): Announcement {
  return {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    text: input.text.trim().slice(0, 300),
    owner: (input.owner ?? "OWNER").trim().slice(0, 40) || "OWNER",
    emoji: (input.emoji ?? "♚").trim().slice(0, 8) || "♚",
    sentAt: Date.now(),
  };
}
