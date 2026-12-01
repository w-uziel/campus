"use client";

import { createContext, useContext, useEffect, useState } from "react";

export type MaterialAction = "download" | "copy";
const STORAGE_KEY = "campus-material-export-v1";
type Value = {
  action: MaterialAction;
  hydrated: boolean;
  setAction: (action: MaterialAction) => void;
};
const Context = createContext<Value | null>(null);

export function MaterialExportProvider({ children }: { children: React.ReactNode }) {
  const [action, setAction] = useState<MaterialAction>("download");
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    const task = window.setTimeout(() => {
      try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
        setAction(saved?.action === "copy" ? "copy" : "download");
      } catch { /* Use the default when stored settings are invalid. */ }
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(task);
  }, []);
  useEffect(() => {
    if (!hydrated) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ action })); }
    catch { /* Keep session settings usable when storage is unavailable. */ }
  }, [action, hydrated]);
  return <Context.Provider value={{ action, hydrated, setAction }}>{children}</Context.Provider>;
}

export function useMaterialExport() {
  const context = useContext(Context);
  if (!context) throw new Error("useMaterialExport requires MaterialExportProvider");
  return context;
}
