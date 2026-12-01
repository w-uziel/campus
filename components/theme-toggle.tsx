"use client";

import { useTheme } from "./theme-provider";
import { SketchIcon } from "./ui/sketch-icon";

export function ThemeToggle() {
  const { hydrated, resolvedTheme, setPreference } = useTheme();
  const nextTheme = resolvedTheme === "dark" ? "light" : "dark";
  const label = hydrated ? `Switch to ${nextTheme} mode` : "Change color mode";

  return (
    <button
      type="button"
      className="icon-button theme-toggle"
      disabled={!hydrated}
      aria-label={label}
      title={label}
      onClick={() => setPreference(nextTheme)}
    >
      <SketchIcon name={hydrated && resolvedTheme === "light" ? "moon" : "sun"} size={17} />
    </button>
  );
}
