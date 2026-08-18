/**
 * Per-user custom colour overrides, layered on top of the light/dark theme.
 * Stored in localStorage (a personal display preference, not server state) and
 * applied as inline CSS custom properties on <html>, which beat the stylesheet
 * in both themes. Only the colours the user actually picks are overridden;
 * everything else keeps following the active theme.
 */
export type CustomTheme = {
  accent?: string;
  background?: string;
  sidebar?: string;
};

const STORAGE_KEY = "dwms-custom-theme";

/** Each customizable slot maps to one or more CSS variables it should drive. */
export const CUSTOM_THEME_VARS: Record<keyof CustomTheme, string[]> = {
  accent: ["--primary", "--ring", "--sidebar-primary", "--sidebar-ring"],
  background: ["--background"],
  sidebar: ["--sidebar"],
};

export function getCustomTheme(): CustomTheme {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as CustomTheme) : {};
  } catch {
    return {};
  }
}

export function applyCustomTheme(theme: CustomTheme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  (Object.keys(CUSTOM_THEME_VARS) as (keyof CustomTheme)[]).forEach((slot) => {
    const value = theme[slot];
    for (const cssVar of CUSTOM_THEME_VARS[slot]) {
      if (value) root.style.setProperty(cssVar, value);
      else root.style.removeProperty(cssVar);
    }
  });
}

export function setCustomTheme(theme: CustomTheme) {
  if (typeof window !== "undefined") window.localStorage.setItem(STORAGE_KEY, JSON.stringify(theme));
  applyCustomTheme(theme);
}

export function clearCustomTheme() {
  if (typeof window !== "undefined") window.localStorage.removeItem(STORAGE_KEY);
  applyCustomTheme({});
}
