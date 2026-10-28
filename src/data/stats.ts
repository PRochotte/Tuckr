// Aggregates for the progress charts. Everything is bucketed by the user's local calendar
// (weeks start on Monday), computed from finished sessions only.
import type { SQLiteDatabase } from 'expo-sqlite';

import { addDays, localDate, weekday } from './util';

export const weekStart = (date: string) => addDays(date, 1 - weekday(date));
const localOf = (iso: string) => localDate(new Date(iso));

// Monday of each week in the period, oldest first, ending with the current week.
export function periodWeeks(weeks: number, today = localDate()): string[] {
  const last = weekStart(today);
  return Array.from({ length: weeks }, (_, i) => addDays(last, -7 * (weeks - 1 - i)));
}

type SetRow = { started_at: string; ended_at: string | null; session: string; value: number; unit: string; s: number; f: number; c: number; b: number };

async function setsSince(db: SQLiteDatabase, since: string) {
  return db.getAllAsync<SetRow>(
    `select w.started_at, w.ended_at, w.id as session, l.value, l.unit,
       e.score_strength as s, e.score_flexibility as f, e.score_cardio as c, e.score_balance as b
     from set_logs l join workout_sessions w on w.id = l.workout_session_id join exercises e on e.id = l.exercise_id
     where w.status = 'finished' and w.started_at >= ?`,
    since,
  );
}

export type WeekPoint = { week: string; sets: number; sessions: number; minutes: number; strength: number; flexibility: number; cardio: number; balance: number };

// Weeks in a row with at least one finished session or run, counting back from this week
// (an empty current week does not break the streak yet).
export async function weekStreak(db: SQLiteDatabase): Promise<number> {
  const rows = await db.getAllAsync<{ d: string }>(
    "select substr(started_at, 1, 10) as d from workout_sessions where status = 'finished' union select run_on as d from runs",
  );
  const weeks = new Set(rows.map((r) => weekStart(r.d)));
  let w = weekStart(localDate());
  if (!weeks.has(w)) w = addDays(w, -7);
  let n = 0;
  while (weeks.has(w)) {
    n++;
    w = addDays(w, -7);
  }
  return n;
}

export async function weeklyStats(db: SQLiteDatabase, weeks: number): Promise<WeekPoint[]> {
  const ws = periodWeeks(weeks);
  const rows = await setsSince(db, new Date(`${ws[0]}T00:00:00`).toISOString());
  const map = new Map<string, WeekPoint & { ids: Set<string>; mins: Map<string, number> }>(
    ws.map((w) => [w, { week: w, sets: 0, sessions: 0, minutes: 0, strength: 0, flexibility: 0, cardio: 0, balance: 0, ids: new Set(), mins: new Map() }]),
  );
  for (const r of rows) {
    const p = map.get(weekStart(localOf(r.started_at)));
    if (!p) continue;
    p.sets += 1;
    p.ids.add(r.session);
    if (r.ended_at) p.mins.set(r.session, Math.max(1, Math.round((Date.parse(r.ended_at) - Date.parse(r.started_at)) / 60000)));
    // training load per quality: each set counts its exercise's 0-10 score
    p.strength += r.s;
    p.flexibility += r.f;
    p.cardio += r.c;
    p.balance += r.b;
  }
  return ws.map((w) => {
    const { ids, mins, ...p } = map.get(w)!;
    return { ...p, sessions: ids.size, minutes: [...mins.values()].reduce((a, b) => a + b, 0) };
  });
}

// Sets per local day, for the consistency heatmap.
export async function dailySets(db: SQLiteDatabase, weeks: number): Promise<Map<string, number>> {
  const ws = periodWeeks(weeks);
  const rows = await setsSince(db, new Date(`${ws[0]}T00:00:00`).toISOString());
  const out = new Map<string, number>();
  for (const r of rows) {
    const d = localOf(r.started_at);
    out.set(d, (out.get(d) ?? 0) + 1);
  }
  return out;
}

export async function loggedExercises(db: SQLiteDatabase) {
  return db.getAllAsync<{ id: string; name: string; default_unit: 'reps' | 'seconds'; sessions: number; last: string }>(
    `select e.id, e.name, e.default_unit, count(distinct w.id) as sessions, max(w.started_at) as last
     from set_logs l join workout_sessions w on w.id = l.workout_session_id join exercises e on e.id = l.exercise_id
     where w.status = 'finished' group by e.id order by last desc`,
  );
}

// bestLoad: heaviest added weight that session (null when done at bodyweight)
export type ExercisePoint = { date: string; best: number; total: number; sets: number; pr: boolean; bestLoad: number | null };

// Best set and total volume per session for one exercise. `pr` marks sessions that beat every earlier one.
export async function exerciseSeries(db: SQLiteDatabase, exerciseId: string, weeks: number): Promise<ExercisePoint[]> {
  const since = new Date(`${periodWeeks(weeks)[0]}T00:00:00`).toISOString();
  const prior = await db.getFirstAsync<{ best: number | null }>(
    `select max(l.value) as best from set_logs l join workout_sessions w on w.id = l.workout_session_id
     where l.exercise_id = ? and w.status = 'finished' and w.started_at < ?`,
    exerciseId,
    since,
  );
  const rows = await db.getAllAsync<{ started_at: string; best: number; total: number; sets: number; best_load: number | null }>(
    `select w.started_at, max(l.value) as best, sum(l.value) as total, count(*) as sets,
       max(case when l.load_kg > 0 then l.load_kg end) as best_load
     from set_logs l join workout_sessions w on w.id = l.workout_session_id
     where l.exercise_id = ? and w.status = 'finished' and w.started_at >= ? group by w.id order by w.started_at`,
    exerciseId,
    since,
  );
  let record = prior?.best ?? 0;
  return rows.map((r) => {
    const pr = r.best > record;
    if (pr) record = r.best;
    return { date: localOf(r.started_at), best: r.best, total: r.total, sets: r.sets, pr, bestLoad: r.best_load };
  });
}

export async function periodTotals(db: SQLiteDatabase, weeks: number) {
  const since = new Date(`${periodWeeks(weeks)[0]}T00:00:00`).toISOString();
  const s = await db.getFirstAsync<{ sessions: number; minutes: number | null }>(
    `select count(*) as sessions, sum((julianday(ended_at) - julianday(started_at)) * 1440) as minutes
     from workout_sessions where status = 'finished' and started_at >= ?`,
    since,
  );
  const sets = await db.getFirstAsync<{ n: number }>(
    `select count(*) as n from set_logs l join workout_sessions w on w.id = l.workout_session_id where w.status = 'finished' and w.started_at >= ?`,
    since,
  );
  // a record counts only when it beats an earlier one (the first time an exercise is done is not a record)
  const prs = await db.getFirstAsync<{ n: number }>(
    `select count(*) as n from personal_records p where p.achieved_at >= ? and exists (
       select 1 from personal_records q where q.exercise_id = p.exercise_id and q.metric = p.metric and q.achieved_at < p.achieved_at)`,
    since,
  );
  return { sessions: s?.sessions ?? 0, minutes: Math.round(s?.minutes ?? 0), sets: sets?.n ?? 0, prs: prs?.n ?? 0 };
}

// Sets per muscle over the last `days` (main work only: warm-up and cool-down do not count), as a
// weekly average. A secondary muscle counts half a set. Every muscle is listed, untrained ones at 0.
export type MuscleLoad = { slug: string; name: string; region: 'upper' | 'core' | 'lower'; perWeek: number };
export async function muscleSets(db: SQLiteDatabase, days: number, today = localDate()): Promise<MuscleLoad[]> {
  const rows = await db.getAllAsync<{ slug: string; name: string; region: MuscleLoad['region']; sets: number }>(
    `select m.slug, m.name, m.body_region as region,
       coalesce((select sum(case when em.is_primary then 1.0 else 0.5 end)
         from set_logs s join workout_sessions w on w.id = s.workout_session_id
         join exercise_muscles em on em.exercise_id = s.exercise_id and em.muscle_id = m.id
         left join routine_items ri on ri.id = s.routine_item_id
         where w.status = 'finished' and substr(w.started_at, 1, 10) > ? and coalesce(ri.phase, 'strength') in ('skill', 'strength')), 0) as sets
     from muscles m order by case m.body_region when 'upper' then 0 when 'core' then 1 else 2 end, m.rowid`,
    addDays(today, -days),
  );
  return rows.map((r) => ({ slug: r.slug, name: r.name, region: r.region, perWeek: Math.round((r.sets * 7 * 10) / days) / 10 }));
}
