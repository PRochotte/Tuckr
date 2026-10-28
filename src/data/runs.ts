import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';

import { getSetting, setSetting } from './settings';
import { weekStart } from './stats';
import { stravaRuns } from './strava';
import type { Run, RunKind, Weather } from './types';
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
export const WEATHER: Weather[] = ['sun', 'clouds', 'rain', 'wind', 'snow', 'fog'];
export const weatherLabel = (w: Weather) =>
  ({ sun: tr('Soleil', 'Sun'), clouds: tr('Nuageux', 'Cloudy'), rain: tr('Pluie', 'Rain'), wind: tr('Vent', 'Wind'), snow: tr('Neige', 'Snow'), fog: tr('Brouillard', 'Fog') })[w];

export type NewRun = Pick<Run, 'run_on' | 'kind' | 'distance_km' | 'duration_s' | 'rpe' | 'notes'> &
  Partial<Pick<Run, 'elevation_m' | 'avg_hr' | 'max_hr' | 'cadence' | 'calories' | 'weather' | 'temp_c'>>;

// Optional figures (Strava, a watch) are kept only when given; out-of-range ones are refused, not clamped.
export async function addRun(db: SQLiteDatabase, r: NewRun) {
  if (!(r.distance_km > 0)) throw new Error(tr('Indique la distance.', 'Enter the distance.'));
  if (!(r.duration_s > 0)) throw new Error(tr('Indique la durée.', 'Enter the duration.'));
  const hr = (v: number | null | undefined) => (v ? Math.round(v) : null);
  for (const v of [r.avg_hr, r.max_hr]) if (v && (v < 30 || v > 250)) throw new Error(tr('Fréquence cardiaque entre 30 et 250.', 'Heart rate between 30 and 250.'));
  if (r.avg_hr && r.max_hr && r.avg_hr > r.max_hr) throw new Error(tr('La FC moyenne dépasse la FC max.', 'Average heart rate is above the max.'));
  if (r.cadence && (r.cadence < 50 || r.cadence > 250)) throw new Error(tr('Cadence entre 50 et 250 pas/min.', 'Cadence between 50 and 250 spm.'));
  if (r.temp_c != null && (r.temp_c < -40 || r.temp_c > 60)) throw new Error(tr('Température entre -40 et 60 °C.', 'Temperature between -40 and 60 °C.'));
  await db.runAsync(
    `insert into runs (id, run_on, kind, distance_km, duration_s, rpe, notes, elevation_m, avg_hr, max_hr, cadence, calories, weather, temp_c, created_at)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    uuid(), r.run_on, r.kind, r.distance_km, r.duration_s, r.rpe, r.notes?.trim() || null,
    r.elevation_m ? Math.round(r.elevation_m) : null, hr(r.avg_hr), hr(r.max_hr), r.cadence ? Math.round(r.cadence) : null,
    r.calories ? Math.round(r.calories) : null, r.weather || null, r.temp_c ?? null, nowIso(),
  );
}

// One line with whatever optional figures and weather were noted, or '' when none.
export function runExtras(r: Run) {
  const weather = r.weather ? r.weather.split(',').map((w) => weatherLabel(w as Weather)).join(', ') : '';
  return [
    r.elevation_m ? `D+ ${r.elevation_m} m` : '',
    r.avg_hr ? tr(`FC ${r.avg_hr}${r.max_hr ? ` (max ${r.max_hr})` : ''} bpm`, `HR ${r.avg_hr}${r.max_hr ? ` (max ${r.max_hr})` : ''} bpm`) : r.max_hr ? tr(`FC max ${r.max_hr} bpm`, `Max HR ${r.max_hr} bpm`) : '',
    r.cadence ? tr(`${r.cadence} pas/min`, `${r.cadence} spm`) : '',
    r.calories ? `${r.calories} kcal` : '',
    [weather, r.temp_c != null ? `${r.temp_c} °C` : ''].filter(Boolean).join(' '),
  ].filter(Boolean).join(' · ');
}

// Strava export: picks activities.csv and adds the runs not already logged (same day, distance within
// 50 m, time within a minute), so importing the same file twice adds nothing.
export async function importStravaFile(db: SQLiteDatabase): Promise<{ added: number; duplicates: number; skipped: number } | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['text/csv', 'text/comma-separated-values', '*/*'], copyToCacheDirectory: true });
  if (res.canceled || !res.assets?.length) return null;
  const asset = res.assets[0];
  const text = process.env.EXPO_OS === 'web' && asset.file ? await asset.file.text() : await new File(asset.uri).text();
  let parsed: ReturnType<typeof stravaRuns>;
  try {
    parsed = stravaRuns(text);
  } catch {
    throw new Error(tr('Ce n’est pas le fichier activities.csv de Strava.', 'This is not Strava’s activities.csv file.'));
  }
  const existing = await db.getAllAsync<{ run_on: string; distance_km: number; duration_s: number }>('select run_on, distance_km, duration_s from runs');
  let added = 0;
  let duplicates = 0;
  let skipped = parsed.skipped;
  await db.withTransactionAsync(async () => {
    for (const r of parsed.runs) {
      const dup = existing.some((e) => e.run_on === r.run_on && Math.abs(e.distance_km - r.distance_km) < 0.05 && Math.abs(e.duration_s - r.duration_s) < 60);
      if (dup) {
        duplicates++;
        continue;
      }
      try {
        await addRun(db, r);
        existing.push(r);
        added++;
      } catch {
        skipped++; // a figure out of range (e.g. a heart-rate glitch)
      }
    }
  });
  return { added, duplicates, skipped };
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
