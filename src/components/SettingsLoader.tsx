"use client";
import { useEffect } from "react";
import { useHistory } from "@/stores/history";
import { useSettings } from "@/stores/settings";

/** Loads saved settings after the first render so server and browser HTML match. */
export function SettingsLoader() {
  useEffect(() => { void useSettings.persist.rehydrate(); void useHistory.persist.rehydrate(); }, []);
  return null;
}
