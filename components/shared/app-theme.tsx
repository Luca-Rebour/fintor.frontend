import AsyncStorage from "@react-native-async-storage/async-storage";
import { vars } from "nativewind";
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { PropsWithChildren } from "react";
import { Platform, useColorScheme, View } from "react-native";
import { APP_COLORS, APP_THEME_COLORS, DARK_APP_COLORS, DARK_THEME_COLORS } from "../../constants/colors";
import type { AppColors } from "../../constants/colors";

export type ThemePreference = "system" | "light" | "dark";
const STORAGE_KEY = "fintor.appearance";

const ThemeContext = createContext<{
  colors: AppColors;
  scheme: "light" | "dark";
  preference: ThemePreference;
  setPreference: (value: ThemePreference) => void;
}>({ colors: APP_COLORS, scheme: "light", preference: "system", setPreference: () => {} });

function storedPreference(value: string | null): ThemePreference {
  return value === "dark" || value === "light" ? value : "system";
}

function readWebPreference(): ThemePreference {
  if (Platform.OS !== "web" || typeof window === "undefined") return "system";
  try { return storedPreference(window.localStorage.getItem(STORAGE_KEY)); }
  catch { return "system"; }
}

function createThemeVariables(palette: typeof DARK_THEME_COLORS, colors: AppColors) {
  const tokens = {
    "--color-bg-primary": palette.bgPrimary,
    "--color-bg-secondary": palette.bgSecondary,
    "--color-surface": palette.surface,
    "--color-border": palette.border,
    "--color-text-primary": palette.textPrimary,
    "--color-text-secondary": palette.textSecondary,
    "--color-text-muted": palette.textMuted,
    "--color-accent-purple": palette.accentPurple,
    "--color-accent-blue": palette.accentBlue,
    "--color-accent-cyan": palette.accentCyan,
    "--color-accent-orange": palette.accentOrange,
    "--color-accent-pink": palette.accentPink,
    "--color-success": palette.success,
    "--color-danger": palette.danger,
    "--color-danger-fill": colors.dangerDark,
    "--color-action-fill": colors.actionFill,
    "--app-card-soft": palette.surface,
    "--app-border": palette.border,
    "--app-text-primary": palette.textPrimary,
    "--app-text-secondary": palette.textSecondary,
    "--app-primary": palette.accentBlue,
    "--app-primary-strong": palette.accentPurple,
    "--app-accent": palette.accentCyan,
    "--app-success": palette.success,
    "--app-login-bg-start": palette.bgPrimary,
    "--app-login-bg-end": palette.bgPrimary,
    "--app-signup-bg-start": palette.bgPrimary,
    "--app-signup-bg-end": palette.bgPrimary,
  };
  return Object.fromEntries(Object.entries(tokens).map(([name, hex]) => [name, toHslChannels(hex)]));
}

function toHslChannels(hex: string) {
  const value = Number.parseInt(hex.slice(1), 16);
  const red = (value >> 16) / 255;
  const green = ((value >> 8) & 255) / 255;
  const blue = (value & 255) / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const lightness = (max + min) / 2;
  const delta = max - min;
  if (!delta) return `0 0% ${lightness * 100}%`;
  const hue = max === red ? (green - blue) / delta : max === green ? (blue - red) / delta + 2 : (red - green) / delta + 4;
  const saturation = delta / (1 - Math.abs(2 * lightness - 1));
  return `${(hue * 60 + 360) % 360} ${saturation * 100}% ${lightness * 100}%`;
}

export function AppThemeProvider({ children }: PropsWithChildren) {
  const systemScheme = useColorScheme();
  const [preference, updatePreference] = useState(readWebPreference);
  const changed = useRef(false);
  const scheme = preference === "system" ? systemScheme === "dark" ? "dark" : "light" : preference;
  const colors = scheme === "dark" ? DARK_APP_COLORS : APP_COLORS;
  const variables = useMemo(() => createThemeVariables(scheme === "dark" ? DARK_THEME_COLORS : APP_THEME_COLORS, colors), [scheme, colors]);

  useEffect(() => {
    if (Platform.OS === "web") {
      const syncPreference = (event: StorageEvent) => {
        if (event.key === STORAGE_KEY || event.key === null) updatePreference(readWebPreference());
      };
      window.addEventListener("storage", syncPreference);
      return () => window.removeEventListener("storage", syncPreference);
    }
    let active = true;
    void AsyncStorage.getItem(STORAGE_KEY).then((value) => {
      if (active && !changed.current) updatePreference(storedPreference(value));
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  useLayoutEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    const root = document.documentElement;
    root.style.colorScheme = preference === "system" ? "" : scheme;
    root.style.backgroundColor = colors.surfacePrimary;
    // Some iOS standalone windows paint an extra strip outside the layout
    // viewport. Continue the active bottom surface there without changing the
    // status-bar background at the top of the screen.
    root.style.backgroundImage = `linear-gradient(to bottom, ${colors.surfacePrimary} 0 50%, var(--fintor-bottom-background, ${colors.surfacePrimary}) 50% 100%)`;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", colors.surfacePrimary);
    for (const [name, value] of Object.entries(variables)) root.style.setProperty(name, value);
  }, [colors.surfacePrimary, preference, scheme, variables]);

  function setPreference(value: ThemePreference) {
    changed.current = true;
    updatePreference(value);
    if (Platform.OS === "web") {
      try {
        if (value === "system") window.localStorage.removeItem(STORAGE_KEY);
        else window.localStorage.setItem(STORAGE_KEY, value);
      } catch { /* The current session can still switch themes. */ }
    } else {
      void (value === "system" ? AsyncStorage.removeItem(STORAGE_KEY) : AsyncStorage.setItem(STORAGE_KEY, value)).catch(() => {});
    }
  }

  return (
    <ThemeContext.Provider value={{ colors, scheme, preference, setPreference }}>
      <View className="flex-1" style={vars(variables)}>{children}</View>
    </ThemeContext.Provider>
  );
}

export function useAppTheme() {
  return useContext(ThemeContext);
}
