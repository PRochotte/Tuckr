import { useSQLiteContext } from 'expo-sqlite';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { getSetting, setSetting } from '@/data/settings';
import { tokens, type AccentName, type ColorRole } from './tokens';

export type ThemeMode = 'system' | 'light' | 'dark';
export type Colors = Record<ColorRole, string>;

type ThemeValue = {
  colors: Colors;
  scheme: 'light' | 'dark';
  mode: ThemeMode;
  accent: AccentName;
  setMode: (mode: ThemeMode) => void;
  setAccent: (accent: AccentName) => void;
};

const ThemeContext = createContext<ThemeValue | null>(null);

export function buildColors(scheme: 'light' | 'dark', accent: AccentName): Colors {
  return { ...tokens[scheme], ...tokens.accents[accent][scheme] } as Colors;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const system = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('system');
  const [accent, setAccentState] = useState<AccentName>(tokens.accentDefault);

  useEffect(() => {
    (async () => {
      const m = await getSetting(db, 'theme_mode');
      const a = await getSetting(db, 'theme_accent');
      if (m === 'light' || m === 'dark' || m === 'system') setModeState(m);
      if (a && a in tokens.accents) setAccentState(a as AccentName);
    })();
  }, [db]);

  const setMode = useCallback(
    (m: ThemeMode) => {
      setModeState(m);
      setSetting(db, 'theme_mode', m);
    },
    [db],
  );
  const setAccent = useCallback(
    (a: AccentName) => {
      setAccentState(a);
      setSetting(db, 'theme_accent', a);
    },
    [db],
  );

  const scheme: 'light' | 'dark' = mode === 'system' ? (system === 'dark' ? 'dark' : 'light') : mode;
  const value = useMemo(
    () => ({ colors: buildColors(scheme, accent), scheme, mode, accent, setMode, setAccent }),
    [scheme, accent, mode, setMode, setAccent],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme must be used inside ThemeProvider');
  return value;
}

export const space = tokens.space;
export const radius = tokens.radius;
export const layout = tokens.layout;
