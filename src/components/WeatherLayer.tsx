"use client";

import { useEffect, useState } from "react";
import { WEATHER_CLASS, WEATHER_LIST, weatherSlug } from "@/lib/admin-settings";
import { useAdminSettings } from "@/lib/use-admin-settings";

/**
 * Applies the admin weather across the whole app: the palette is pushed onto
 * <html> (so every page repaints) and the animated effect lives in a fixed
 * overlay above the page.
 */
export function WeatherLayer() {
  const { settings } = useAdminSettings();
  const [fx, setFx] = useState("");

  useEffect(() => {
    const classes = WEATHER_CLASS[settings.weather] ?? "";
    const root = document.documentElement;
    root.classList.remove(
      "weather-active",
      "weather-dark",
      ...WEATHER_LIST.map((k) => weatherSlug(k)),
    );
    if (settings.weather !== "Clear") {
      root.classList.add("weather-active");
      root.classList.add(weatherSlug(settings.weather));
    }
    if (settings.darkMode) root.classList.add("weather-dark");
    setFx(classes.includes("admin-weather") ? classes.split(" ").pop() ?? "" : "");
  }, [settings.weather, settings.darkMode]);

  if (!fx) return null;

  return (
    <div className={`weather-fx ${fx}`} aria-hidden>
      <div className="weather-fx-layer weather-fx-back" />
      <div className="weather-fx-layer weather-fx-mid" />
      <div className="weather-fx-layer weather-fx-front" />
    </div>
  );
}
