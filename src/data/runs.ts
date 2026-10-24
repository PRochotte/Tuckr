import type { SQLiteDatabase } from 'expo-sqlite';

import { getSetting, setSetting } from './settings';
import { weekStart } from './stats';
import type { Run, RunKind } from './types';
import { addDays, localDate, nowIso, uuid, weekday } from './util';
import { t as tr } from '@/i18n';

export const runKindLabel = (k: RunKind) =>
  k === 'easy'
    ? tr('Footing', 'Easy run')
    : k === 'intervals'
      ? tr('Fractionné', 'Intervals')
      : k === 'tempo'
        ? tr('Tempo', 'Tempo')
        : k === 'long'
          ? tr('Sortie longue', 'Long run')
          : tr('Course / test', 'Race / test');

export const RUN_KINDS: RunKind[] = ['easy', 'intervals', 'tempo', 'long', 'race'];

// ---------- log ----------
export async function addRun(db: SQLiteDatabase, r: Omit<Run, 'id' | 'created_at'>) {
  if (!(r.distance_km > 0)) throw new Error(tr('Indique la distance.', 'Enter the distance.'));
  if (!(r.duration_s > 0)) throw new Error(tr('Indique la durée.', 'Enter the duration.'));
  await db.runAsync(
    'insert into runs (id, run_on, kind, distance_km, duration_s, rpe, notes, created_at) values (?, ?, ?, ?, ?, ?, ?, ?)',
    uuid(), r.run_on, r.kind, r.distance_km, r.duration_s, r.rpe, r.notes?.trim() || null, nowIso(),
  );
}

export async function deleteRun(db: SQLiteDatabase, id: string) {
  await db.runAsync('delete from runs where id = ?', id);
}

export async function listRuns(db: SQLiteDatabase, limit = 50) {
  return db.getAllAsync<Run>('select * from runs order by run_on desc, created_at desc limit ?', limit);
}

// seconds per km
export const pace = (r: Pick<Run, 'distance_km' | 'duration_s'>) => r.duration_s / r.distance_km;

export function formatPace(secPerKm: number) {
  const s = Math.round(secPerKm);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} /km`;
}

export function formatDuration(sec: number) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}

// ---------- plan settings ----------
export type RunSettings = { days: number[]; longStartKm: number };

export async function getRunSettings(db: SQLiteDatabase): Promise<RunSettings> {
  const days = (await getSetting(db, 'run_days')) ?? '3,6';
  const start = Number((await getSetting(db, 'run_long_start_km')) ?? 5);
  return { days: days ? days.split(',').map(Number).filter((d) => d >= 1 && d <= 7).sort() : [], longStartKm: start > 0 ? start : 5 };
}

export async function saveRunSettings(db: SQLiteDatabase, s: RunSettings) {
  await setSetting(db, 'run_days', [...s.days].sort().join(','));
  await setSetting(db, 'run_long_start_km', String(s.longStartKm));
}

// ---------- next sessions ----------
// Two days a week: the last one is the long run, the other one alternates intervals and tempo.
// Intervals add one repeat per session (6 → 10 × 1 min, then 6 → 10 × 90 s); tempo adds 3 min (15 → 30 min).
// The long run grows about 10 % a week, holds when the last one felt very hard (RPE 9+),
// and every 4th one is a recovery run at 80 %.
export type PlannedRun = { date: string; kind: RunKind; title: string; detail: string; distance_km: number | null; minutes: number | null };

const half = (v: number) => Math.round(v * 2) / 2;

export async function planRun(db: SQLiteDatabase, date: string, s?: RunSettings): Promise<PlannedRun | null> {
  const st = s ?? (await getRunSettings(db));
  const wd = weekday(date);
  if (!st.days.includes(wd)) return null;
  const isLong = wd === st.days[st.days.length - 1];

  if (isLong) {
    const longs = await db.getAllAsync<{ distance_km: number; rpe: number | null }>(
      "select distance_km, rpe from runs where kind = 'long' and run_on < ? order by run_on desc limit 3",
      date,
    );
    const done = (await db.getFirstAsync<{ n: number }>("select count(*) as n from runs where kind = 'long' and run_on < ?", date))?.n ?? 0;
    const ref = longs.length ? Math.max(...longs.map((l) => l.distance_km)) : st.longStartKm;
    const recovery = done > 0 && (done + 1) % 4 === 0;
    const hard = (longs[0]?.rpe ?? 0) >= 9;
    const km = !longs.length ? st.longStartKm : recovery ? half(ref * 0.8) : hard ? half(ref) : half(ref + Math.max(0.5, ref * 0.1));
    return {
      date,
      kind: 'long',
      distance_km: km,
      minutes: null,
      title: tr(`Sortie longue · ${km} km`, `Long run · ${km} km`),
      detail: recovery
        ? tr('Semaine de récupération : distance réduite, allure facile.', 'Recovery week: shorter distance, easy pace.')
        : tr('Allure facile, tu dois pouvoir parler en courant.', 'Easy pace: you should be able to talk while running.'),
    };
  }

  const last = await db.getFirstAsync<{ kind: RunKind }>("select kind from runs where kind in ('intervals','tempo') and run_on < ? order by run_on desc limit 1", date);
  const kind: RunKind = last?.kind === 'intervals' ? 'tempo' : 'intervals';
  const n = (await db.getFirstAsync<{ n: number }>('select count(*) as n from runs where kind = ? and run_on < ?', kind, date))?.n ?? 0;
  if (kind === 'intervals') {
    const long = n >= 5;
    const reps = Math.min(10, 6 + (long ? n - 5 : n));
    const work = long ? 90 : 60;
    return {
      date,
      kind,
      distance_km: null,
      minutes: 20 + Math.round((reps * work * 2) / 60),
      title: tr(`Fractionné · ${reps} × ${work === 60 ? '1 min' : '1 min 30'}`, `Intervals · ${reps} × ${work === 60 ? '1 min' : '90 s'}`),
      detail: tr(
        `10 min d’échauffement, puis ${reps} × ${work} s rapide / ${work} s en trottinant, 10 min de retour au calme.`,
        `10 min warm-up, then ${reps} × ${work} s fast / ${work} s jogging, 10 min cool-down.`,
      ),
    };
  }
  const minutes = Math.min(30, 15 + 3 * n);
  return {
    date,
    kind,
    distance_km: null,
    minutes: minutes + 20,
    title: tr(`Tempo · ${minutes} min`, `Tempo · ${minutes} min`),
    detail: tr(
      `10 min d’échauffement, ${minutes} min à allure soutenue mais tenable, 10 min de retour au calme.`,
      `10 min warm-up, ${minutes} min at a comfortably hard pace, 10 min cool-down.`,
    ),
  };
}

// Next planned run from `from` on (today included unless a run is already logged today).
export async function nextRun(db: SQLiteDatabase, from = localDate()): Promise<PlannedRun | null> {
  const s = await getRunSettings(db);
  if (!s.days.length) return null;
  for (let i = 0; i < 8; i++) {
    const d = addDays(from, i);
    if (!s.days.includes(weekday(d))) continue;
    const logged = await db.getFirstAsync('select 1 from runs where run_on = ?', d);
    if (logged) continue;
    return planRun(db, d, s);
  }
  return null;
}

// ---------- stats ----------
export type RunWeek = { week: string; km: number; runs: number };

export async function weeklyRunKm(db: SQLiteDatabase, weeks: number, today = localDate()): Promise<RunWeek[]> {
  const first = addDays(weekStart(today), -7 * (weeks - 1));
  const rows = await db.getAllAsync<{ run_on: string; distance_km: number }>('select run_on, distance_km from runs where run_on >= ?', first);
  const out: RunWeek[] = Array.from({ length: weeks }, (_, i) => ({ week: addDays(first, 7 * i), km: 0, runs: 0 }));
  for (const r of rows) {
    const w = out.find((x) => x.week === weekStart(r.run_on));
    if (w) {
      w.km += r.distance_km;
      w.runs += 1;
    }
  }
  return out.map((w) => ({ ...w, km: Math.round(w.km * 10) / 10 }));
}

export async function runsSince(db: SQLiteDatabase, weeks: number, today = localDate()) {
  return db.getAllAsync<Run>('select * from runs where run_on >= ? order by run_on', addDays(weekStart(today), -7 * (weeks - 1)));
}
