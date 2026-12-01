export type ThemePreference = "system" | "light" | "dark";
export type ResolvedTheme = Exclude<ThemePreference, "system">;
export type VisualStyle = "sketch" | "professional";
export type CoolnessLevel = "alive" | "muted" | "dead";

export const THEME_STORAGE_KEY = "campus-theme-v1";
export const VISUAL_STYLE_STORAGE_KEY = "campus-visual-style-v1";

export const COOLNESS_STORAGE_KEY = "campus-coolness-v1";

export const VISUAL_STYLE_LABELS: Record<VisualStyle, string> = { sketch: "Sketch", professional: "Professional" };

export const THEME_COLORS: Record<VisualStyle, Record<ResolvedTheme, string>> = {
  sketch: {
    dark: "#11100f",
    light: "#f3eee4",
  },
  professional: {
    dark: "#171b22",
    light: "#f7f8fa",
  },
};

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === "system" || value === "light" || value === "dark";
}

export function isVisualStyle(value: unknown): value is VisualStyle {
  return value === "sketch" || value === "professional";
}

export function isCoolnessLevel(value: unknown): value is CoolnessLevel {
  return value === "alive" || value === "muted" || value === "dead";
}

export function resolveTheme(preference: ThemePreference, systemPrefersDark: boolean): ResolvedTheme {
  return preference === "system" ? (systemPrefersDark ? "dark" : "light") : preference;
}

export const THEME_INIT_SCRIPT = `(() => {
  const themeKey = ${JSON.stringify(THEME_STORAGE_KEY)};
  const styleKey = ${JSON.stringify(VISUAL_STYLE_STORAGE_KEY)};
  const coolnessKey = ${JSON.stringify(COOLNESS_STORAGE_KEY)};
  const colors = ${JSON.stringify(THEME_COLORS)};
  let preference = "system";
  let style = "sketch";
  let coolness = "alive";
  try {
    const savedTheme = localStorage.getItem(themeKey);
    const savedStyle = localStorage.getItem(styleKey);
    const savedCoolness = localStorage.getItem(coolnessKey);
    if (savedTheme === "light" || savedTheme === "dark") preference = savedTheme;
    if (savedStyle === "professional") style = savedStyle;
    if (savedCoolness === "muted" || savedCoolness === "dead") coolness = savedCoolness;
  } catch {}
  try {
    if (localStorage.getItem(styleKey) === "digital") localStorage.removeItem(styleKey);
  } catch {}
  const theme = preference === "system"
    ? (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
    : preference;
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.dataset.style = style;
  root.dataset.coolness = coolness;
  root.style.colorScheme = theme;
  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) themeColor.setAttribute("content", colors[style][theme]);
})();`;
