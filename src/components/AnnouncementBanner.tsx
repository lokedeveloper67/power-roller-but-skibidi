"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** A transient announcement pushed from the admin panel. */
export type LiveAnnouncement = {
  id: string;
  text: string;
  owner: string;
  emoji: string;
  sentAt: number;
};

/** How long the strip stays visible before it fades away (ms). */
const VISIBLE_MS = 6000;
/** Fallback poll interval in case the event stream is unavailable (ms). */
const POLL_MS = 2000;

export function AnnouncementBanner() {
  const [announcement, setAnnouncement] = useState<LiveAnnouncement | null>(null);
  const [leaving, setLeaving] = useState(false);
  const lastId = useRef<string | null>(null);
  const timer = useRef<number | null>(null);
  const clearTimer = useRef<number | null>(null);

  const show = useCallback((next: LiveAnnouncement) => {
    if (!next?.id || next.id === lastId.current) return;
    lastId.current = next.id;
    setAnnouncement(next);
    setLeaving(false);
    if (timer.current) window.clearTimeout(timer.current);
    if (clearTimer.current) window.clearTimeout(clearTimer.current);
    // Fade out after the visible window, then unmount completely.
    timer.current = window.setTimeout(() => setLeaving(true), VISIBLE_MS);
    clearTimer.current = window.setTimeout(() => setAnnouncement(null), VISIBLE_MS + 700);
  }, []);

  // 1) Instant delivery over Server-Sent Events.
  useEffect(() => {
    let source: EventSource | null = null;
    let retry: number | null = null;
    let closed = false;

    const connect = () => {
      if (closed) return;
      source = new EventSource("/api/announcements");
      source.onmessage = (event) => {
        try {
          show(JSON.parse(event.data) as LiveAnnouncement);
        } catch {
          /* ignore malformed payloads */
        }
      };
      source.onerror = () => {
        source?.close();
        if (!closed) retry = window.setTimeout(connect, 5000);
      };
    };
    connect();

    return () => {
      closed = true;
      if (retry) window.clearTimeout(retry);
      source?.close();
    };
  }, [show]);

  // 2) Fallback poll so announcements still land without the event stream.
  useEffect(() => {
    const poll = async () => {
      try {
        const res = await fetch("/api/settings", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { settings?: { lastAnnouncement?: LiveAnnouncement | null } };
        const last = data?.settings?.lastAnnouncement;
        if (last && Date.now() - last.sentAt < 30000) show(last);
      } catch {
        /* offline: the event stream may still deliver */
      }
    };
    const id = window.setInterval(() => void poll(), POLL_MS);
    void poll();
    return () => window.clearInterval(id);
  }, [show]);

  // 3) Make room at the top of the page while the strip is on screen.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("has-announcement", Boolean(announcement));
    return () => root.classList.remove("has-announcement");
  }, [announcement]);

  useEffect(() => {
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
      if (clearTimer.current) window.clearTimeout(clearTimer.current);
    };
  }, []);

  if (!announcement) return null;

  return (
    <div
      className={`announce-strip ${leaving ? "announce-strip-out" : ""}`}
      role="status"
      aria-live="polite"
    >
      <div className="announce-inner">
        <span className="announce-badge" aria-hidden>
          {announcement.emoji}
        </span>
        <span className="announce-owner">{announcement.owner.toUpperCase()}:</span>
        <span className="announce-text">{announcement.text}</span>
      </div>
    </div>
  );
}
