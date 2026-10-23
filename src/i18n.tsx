// Two languages, French (source) and English. Strings are written inline as t('français', 'English').
// The app language and the exercise-name language are separate settings, so French UI with English
// exercise names (front lever, pull-up…) is possible. Changing either remounts the app below the
// provider, so every screen re-renders in the new language.
import { useSQLiteContext } from 'expo-sqlite';
import { createContext, Fragment, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { getSetting, setSetting } from '@/data/settings';
import { applyCatalogText } from '@/db/seed';

export type Lang = 'fr' | 'en';

function deviceLang(): Lang {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase().startsWith('fr') ? 'fr' : 'en';
  } catch {
    return 'fr';
  }
}

let current: Lang = deviceLang();

export const t = (fr: string, en: string) => (current === 'en' ? en : fr);
export const getLang = () => current;
export const locale = () => (current === 'en' ? 'en-GB' : 'fr-FR');
export const speechLang = () => (current === 'en' ? 'en-GB' : 'fr-FR');

// The catalogue text stored in the database follows the settings; rewritten only when they change.
export async function ensureCatalogText(db: ReturnType<typeof useSQLiteContext>, ui: Lang, ex: Lang) {
  const want = `${ui}|${ex}`;
  if ((await getSetting(db, 'catalog_text')) === want) return;
  await applyCatalogText(db, ui, ex);
  await setSetting(db, 'catalog_text', want);
}

type LanguageValue = { lang: Lang; exerciseLang: Lang; setLanguage: (lang: Lang, exerciseLang: Lang) => Promise<void> };
const LanguageContext = createContext<LanguageValue | null>(null);

export function LanguageProvider({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const db = useSQLiteContext();
  const [state, setState] = useState<{ lang: Lang; exerciseLang: Lang } | null>(null);

  useEffect(() => {
    (async () => {
      const stored = await getSetting(db, 'lang');
      const lang: Lang = stored === 'en' || stored === 'fr' ? stored : deviceLang();
      const ex = await getSetting(db, 'exercise_lang');
      const exerciseLang: Lang = ex === 'en' || ex === 'fr' ? ex : lang;
      current = lang;
      await ensureCatalogText(db, lang, exerciseLang);
      setState({ lang, exerciseLang });
    })();
  }, [db]);

  const setLanguage = useCallback(
    async (lang: Lang, exerciseLang: Lang) => {
      await ensureCatalogText(db, lang, exerciseLang);
      await setSetting(db, 'lang', lang);
      await setSetting(db, 'exercise_lang', exerciseLang);
      current = lang;
      setState({ lang, exerciseLang });
    },
    [db],
  );

  const value = useMemo(() => (state ? { ...state, setLanguage } : null), [state, setLanguage]);
  if (!value) return fallback;
  return (
    <LanguageContext.Provider value={value}>
      <Fragment key={`${value.lang}-${value.exerciseLang}`}>{children}</Fragment>
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageValue {
  const value = useContext(LanguageContext);
  if (!value) throw new Error('useLanguage must be used inside LanguageProvider');
  return value;
}
