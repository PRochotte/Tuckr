import { useFocusEffect } from 'expo-router';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

import { runDailyRules } from '@/coach/engine';
import { syncReminders } from '@/notify';
import { autoBackup } from './backup';
import { getProfile } from './profile';
import { rollForward } from './programs';
import type { Profile } from './types';

export const useDb = useSQLiteContext;

// Loads data when the screen gains focus, so lists are fresh after coming back from another screen.
export function useLoad<T>(fn: (db: SQLiteDatabase) => Promise<T>, deps: unknown[] = []) {
  const db = useSQLiteContext();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  });
  const key = JSON.stringify(deps);
  const reload = useCallback(async () => {
    try {
      setData(await fnRef.current(db));
      setError(null);
    } catch (e) {
      setError(e as Error);
    }
    // key stands for the caller's deps: reload when they change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, key]);
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );
  return { data, error, reload, loading: data === null && error === null };
}

type ProfileValue = { profile: Profile | null; ready: boolean; refresh: () => Promise<void> };
const ProfileContext = createContext<ProfileValue>({ profile: null, ready: false, refresh: async () => {} });

export function ProfileProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [ready, setReady] = useState(false);
  const refresh = useCallback(async () => {
    setProfile(await getProfile(db));
    setReady(true);
  }, [db]);
  useEffect(() => {
    getProfile(db).then((p) => {
      setProfile(p);
      setReady(true);
    });
    runDailyRules(db).catch(() => {});
    rollForward(db)
      .then(() => syncReminders(db))
      .catch(() => {});
    autoBackup(db).catch(() => {});
  }, [db]);
  return <ProfileContext.Provider value={{ profile, ready, refresh }}>{children}</ProfileContext.Provider>;
}

export const useProfile = () => useContext(ProfileContext);
