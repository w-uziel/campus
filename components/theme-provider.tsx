"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  COOLNESS_STORAGE_KEY,
  isCoolnessLevel,
  isThemePreference,
  isVisualStyle,
  resolveTheme,
  THEME_COLORS,
  THEME_STORAGE_KEY,
  VISUAL_STYLE_STORAGE_KEY,
  type CoolnessLevel,
  type ResolvedTheme,
  type ThemePreference,
  type VisualStyle,
} from "@/lib/theme";

type ThemeContextValue = {
  hydrated: boolean;
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  visualStyle: VisualStyle;
  coolness: CoolnessLevel;
  setPreference: (preference: ThemePreference) => void;
  setVisualStyle: (style: VisualStyle) => void;
  setCoolness: (level: CoolnessLevel) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);
const SYSTEM_QUERY = "(prefers-color-scheme: dark)";

function subscribeToHydration() {
  return () => {};
}

function readPreference(): ThemePreference {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return isThemePreference(saved) ? saved : "system";
  } catch {
    return "system";
  }
}

function readVisualStyle(): VisualStyle {
  try {
    const saved = localStorage.getItem(VISUAL_STYLE_STORAGE_KEY);
    return isVisualStyle(saved) ? saved : "sketch";
  } catch {
    return "sketch";
  }
}

function readCoolness(): CoolnessLevel {
  try {
    const saved = localStorage.getItem(COOLNESS_STORAGE_KEY);
    return isCoolnessLevel(saved) ? saved : "alive";
  } catch {
    return "alive";
  }
}

function applyAppearance(theme: ResolvedTheme, style: VisualStyle, animate: boolean) {
  const root = document.documentElement;
  const shouldAnimate = animate && style !== "professional" && root.dataset.coolness !== "dead";
  if (!shouldAnimate) root.classList.remove("theme-changing");
  if (shouldAnimate) root.classList.add("theme-changing");
  root.dataset.theme = theme;
  root.dataset.style = style;
  root.style.colorScheme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLORS[style][theme]);
  if (shouldAnimate) window.setTimeout(() => root.classList.remove("theme-changing"), 220);
}

type AppearanceState = {
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  visualStyle: VisualStyle;
  coolness: CoolnessLevel;
};

function readAppearance(): AppearanceState {
  const preference = readPreference();
  return {
    preference,
    resolvedTheme: resolveTheme(preference, window.matchMedia?.(SYSTEM_QUERY).matches ?? false),
    visualStyle: readVisualStyle(),
    coolness: readCoolness(),
  };
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [appearance, setAppearance] = useState<AppearanceState>(() => typeof window === "undefined"
    ? { preference: "system", resolvedTheme: "dark", visualStyle: "sketch", coolness: "alive" }
    : readAppearance());
  const currentAppearance = useRef(appearance);
  const hydrated = useSyncExternalStore(subscribeToHydration, () => true, () => false);

  // Every update uses the latest full snapshot, including updates before React
  // renders again. Color/style storage events can arrive in the same task.
  const syncAppearance = useCallback((patch: Partial<AppearanceState>, animate: boolean, systemPrefersDark?: boolean) => {
    const next = { ...currentAppearance.current, ...patch };
    next.resolvedTheme = resolveTheme(next.preference, systemPrefersDark ?? (window.matchMedia?.(SYSTEM_QUERY).matches ?? false));
    currentAppearance.current = next;
    setAppearance(next);
    document.documentElement.dataset.coolness = next.coolness;
    applyAppearance(next.resolvedTheme, next.visualStyle, animate);
  }, []);

  useEffect(() => {
    const media = window.matchMedia?.(SYSTEM_QUERY);
    function handleSystemChange(event: MediaQueryListEvent) {
      if (currentAppearance.current.preference === "system") syncAppearance({}, true, event.matches);
    }
    function handleStorage(event: StorageEvent) {
      if (event.storageArea && event.storageArea !== localStorage) return;
      if (event.key === null || [THEME_STORAGE_KEY, VISUAL_STYLE_STORAGE_KEY, COOLNESS_STORAGE_KEY].includes(event.key)) {
        // Read all current values instead of applying an older queued event's
        // value with stale color/style values from a render closure.
        syncAppearance(readAppearance(), true);
      }
    }
    if (media?.addEventListener) media.addEventListener("change", handleSystemChange);
    else media?.addListener?.(handleSystemChange);
    window.addEventListener("storage", handleStorage);
    return () => {
      if (media?.removeEventListener) media.removeEventListener("change", handleSystemChange);
      else media?.removeListener?.(handleSystemChange);
      window.removeEventListener("storage", handleStorage);
    };
  }, [syncAppearance]);

  const setPreference = useCallback((preference: ThemePreference) => {
    try {
      if (preference === "system") localStorage.removeItem(THEME_STORAGE_KEY);
      else localStorage.setItem(THEME_STORAGE_KEY, preference);
    } catch { /* Keep the explicit choice for this session. */ }
    syncAppearance({ preference }, true);
  }, [syncAppearance]);

  const setVisualStyle = useCallback((visualStyle: VisualStyle) => {
    try {
      if (visualStyle === "sketch") localStorage.removeItem(VISUAL_STYLE_STORAGE_KEY);
      else localStorage.setItem(VISUAL_STYLE_STORAGE_KEY, visualStyle);
    } catch { /* Keep the explicit choice for this session. */ }
    syncAppearance({ visualStyle }, false);
  }, [syncAppearance]);

  const setCoolness = useCallback((coolness: CoolnessLevel) => {
    try {
      if (coolness === "alive") localStorage.removeItem(COOLNESS_STORAGE_KEY);
      else localStorage.setItem(COOLNESS_STORAGE_KEY, coolness);
    } catch { /* Keep the explicit choice for this session. */ }
    syncAppearance({ coolness }, false);
  }, [syncAppearance]);

  const value = useMemo(
    () => ({ hydrated, ...appearance, setPreference, setVisualStyle, setCoolness }),
    [hydrated, appearance, setPreference, setVisualStyle, setCoolness],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used within ThemeProvider");
  return context;
}
