"use client";

import { useEffect, useState } from "react";
import {
  ADMIN_SETTINGS_CHANGED,
  DEFAULT_SETTINGS,
  getPersonalSettings,
  mergeSettings,
  type AdminSettings,
} from "./admin-settings";

const POLL_MS = 5000;

/**
 * Shared client-side store for the effective admin settings.
 *
 * Global values live on the server and are polled so everybody picks up
 * changes (luck boosts, events, global weather) without a reload. Personal
 * overrides live in localStorage and only affect this browser.
 */
let globalSettings: AdminSettings = DEFAULT_SETTINGS;
let personalSettings: Partial<AdminSettings> = {};
const listeners = new Set<(s: AdminSettings) => void>();
let poller: number | null = null;
let inflight = false;

function emit() {
  const merged = mergeSettings(globalSettings, personalSettings);
  listeners.forEach((fn) => fn(merged));
}

export async function refreshGlobalSettings() {
  if (inflight) return;
  inflight = true;
  try {
    const res = await fetch("/api/settings", { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as { settings?: AdminSettings };
      if (data?.settings) {
        globalSettings = data.settings;
        emit();
      }
    }
  } catch {
    /* offline: keep the last known settings */
  } finally {
    inflight = false;
  }
}

function startPolling() {
  if (poller !== null) return;
  poller = window.setInterval(() => void refreshGlobalSettings(), POLL_MS);
  document.addEventListener("visibilitychange", onVisible);
}

function stopPolling() {
  if (poller === null) return;
  window.clearInterval(poller);
  poller = null;
  document.removeEventListener("visibilitychange", onVisible);
}

function onVisible() {
  if (document.visibilityState === "visible") void refreshGlobalSettings();
}

/**
 * Effective settings for this browser: the global settings fetched from the
 * server, overlaid with this browser's personal overrides.
 */
export function useAdminSettings() {
  const [settings, setSettings] = useState<AdminSettings>(() =>
    mergeSettings(globalSettings, getPersonalSettings()),
  );
  const [global, setGlobal] = useState<AdminSettings>(globalSettings);
  const [personal, setPersonalState] = useState<Partial<AdminSettings>>(() =>
    getPersonalSettings(),
  );

  useEffect(() => {
    const onChange = () => {
      const next = getPersonalSettings();
      personalSettings = next;
      setPersonalState(next);
      setSettings(mergeSettings(globalSettings, next));
    };
    const onRemote = () => {
      setGlobal(globalSettings);
      const merged = mergeSettings(globalSettings, personalSettings);
      setSettings(merged);
    };
    listeners.add(onRemote);
    window.addEventListener(ADMIN_SETTINGS_CHANGED, onChange);
    window.addEventListener("storage", onChange);
    void refreshGlobalSettings();
    startPolling();
    return () => {
      listeners.delete(onRemote);
      window.removeEventListener(ADMIN_SETTINGS_CHANGED, onChange);
      window.removeEventListener("storage", onChange);
      if (listeners.size === 0) stopPolling();
    };
  }, []);

  return {
    settings,
    global,
    personal,
    refresh: refreshGlobalSettings,
  };
}
