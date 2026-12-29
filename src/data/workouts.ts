import type { SQLiteDatabase } from 'expo-sqlite';

import { evaluateAfterWorkout, addMessage, type Unlock } from '@/coach/engine';
import { defaultItem, getRoutineWithItems } from './programs';
import { addItem, newRoutine } from './routines';
import type { Exercise, Phase, Place, RoutineFormat, RoutineItem } from './types';
import { addDays, daysBetween, localDate, nowIso, uuid, weekday } from './util';
import { t as tr } from '@/i18n';

// next_target: the lowest target of the sets. next_bumped: how many of the first sets ask one more, after a
// session short of its targets (10/10/9). bump_sets: sets in the routine.
// fresh: first time in a program imported since the exercise was last trained, so it starts where the program says.
export type PlanItem = RoutineItem & { exercise_name: string; next_target: number; next_bumped: number; bump_sets: number; fresh: boolean };

// A target (or a load) goes up after this many clean sessions in a row: every set at the target, RPE 8 at most.
const CLEAN_SESSIONS = 2;

// Restart point after a session short of its targets: what was actually done, spread evenly over the sets
// (10/8/6 -> 8/8/8, 10/10/9 -> 10/10/9). The remainder goes to the first sets.
export function restartFrom(values: number[], maxBumps: number) {
  const total = values.reduce((a, b) => a + b, 0);
  const target = Math.max(1, Math.floor(total / values.length));
  const bumps = Math.max(0, Math.min(maxBumps, total - target * values.length));
  return { target, bumps };
}

// Target of one set (1-based) in classic sets: the first `next_bumped` sets ask one more.
export function setTarget(item: Pick<PlanItem, 'unit' | 'next_target' | 'next_bumped'>, setNo: number) {
  return item.next_target + (setNo <= (item.next_bumped ?? 0) ? 1 : 0);
}

// "10/10/9" when the sets differ, "10" when they are all the same
export function targetsLabel(item: Pick<PlanItem, 'unit' | 'next_target' | 'next_bumped'>, sets: number) {
  if (!item.next_bumped || sets < 2) return String(item.next_target);
  return Array.from({ length: sets }, (_, k) => setTarget(item, k + 1)).join('/');
}
// load_kg: added weight (> 0) or assistance (< 0) actually used for the set
export type LoggedSet = { exercise_id: string; routine_item_id: string | null; set_no: number; value: number; unit: 'reps' | 'seconds'; rpe: number | null; load_kg: number | null };

// The version of a planned session to do: away from home, or at home. At home, the catch-up version
// replaces the usual one when an earlier session of the same week was done away.
export async function routineForPlace(db: SQLiteDatabase, plannedId: string, away: boolean): Promise<string> {
  const p = (await db.getFirstAsync<{ journey_id: string; scheduled_on: string; routine_id: string; away_routine_id: string | null; catchup_routine_id: string | null }>(
    'select p.journey_id, p.scheduled_on, p.routine_id, r.away_routine_id, r.catchup_routine_id from planned_sessions p join routines r on r.id = p.routine_id where p.id = ?',
    plannedId,
  ))!;
  if (away) return p.away_routine_id ?? p.routine_id;
  if (!p.catchup_routine_id) return p.routine_id;
  const wasAway = await db.getFirstAsync(
    `select 1 from workout_sessions w join planned_sessions p on p.id = w.planned_session_id join routines r on r.id = p.routine_id
     where w.status = 'finished' and w.routine_id = r.away_routine_id and p.journey_id = ? and p.scheduled_on >= ? and p.scheduled_on < ?`,
    p.journey_id, addDays(p.scheduled_on, 1 - weekday(p.scheduled_on)), p.scheduled_on,
  );
  return wasAway ? p.catchup_routine_id : p.routine_id;
}

// No routine: a free session, built by adding exercises as you go.
// No planned session given: the routine counts for its next planned day this week, so the program
// can be followed in any order (null opts out).
export async function startWorkout(db: SQLiteDatabase, opts: { routineId: string | null; plannedSessionId?: string | null; place?: Place }): Promise<string> {
  // resume an unfinished session for the same routine (or free session) instead of opening a second one
  const open = await db.getFirstAsync<{ id: string }>(
    "select id from workout_sessions where status = 'in_progress' and routine_id is ? order by started_at desc limit 1",
    opts.routineId,
  );
  if (open) {
    if (opts.place) await db.runAsync('update workout_sessions set place = ? where id = ?', opts.place, open.id);
    return open.id;
  }
  const routine = opts.routineId ? (await getRoutineWithItems(db, opts.routineId)).routine : null;
  let planned = opts.plannedSessionId;
  if (planned === undefined && opts.routineId) {
    const today = localDate();
    const monday = addDays(today, 1 - weekday(today));
    planned =
      (
        await db.getFirstAsync<{ id: string }>(
          `select p.id from planned_sessions p join journeys j on j.id = p.journey_id
           where j.status = 'active' and p.status = 'planned' and p.scheduled_on >= ? and p.scheduled_on < ?
             and p.routine_id in (select id from routines where ? in (id, away_routine_id, catchup_routine_id))
           order by p.scheduled_on limit 1`,
          monday, addDays(monday, 7), opts.routineId,
        )
      )?.id ?? null;
  }
  // the other version was opened by mistake and nothing was logged: close it, only one stays in progress
  if (planned) {
    await db.runAsync(
      `update workout_sessions set status = 'abandoned', ended_at = ? where planned_session_id = ? and status = 'in_progress'
         and not exists (select 1 from set_logs where workout_session_id = workout_sessions.id)`,
      nowIso(), planned,
    );
  }
  const id = uuid();
  await db.runAsync(
    "insert into workout_sessions (id, planned_session_id, routine_id, routine_name, started_at, status, place) values (?, ?, ?, ?, ?, 'in_progress', ?)",
    id, planned ?? null, opts.routineId, routine?.name ?? tr('Séance libre', 'Free session'), nowIso(), opts.place ?? null,
  );
  return id;
}

// ---------- changes made during a session ----------
// Kept on the session (not the routine) so a one-off change does not rewrite the plan; the player
// offers to copy them into the routine when the session ends.
export type PlanEdits = {
  added: { id: string; exercise_id: string; phase: Phase }[];
  replaced: Record<string, string>; // plan item id -> exercise used instead
  skipped: string[]; // plan item ids: no more sets today
  extra: Record<string, number>; // plan item id -> sets added
  clock?: number; // EMOM / AMRAP start, ms since epoch
  mods?: Record<string, ItemMod>; // plan item id -> how it is done today (weighted, band, explosive…)
};
export type ItemMod = Pick<RoutineItem, 'resistance' | 'load_kg' | 'style' | 'eccentric' | 'band'>;
const NO_EDITS: PlanEdits = { added: [], replaced: {}, skipped: [], extra: {} };
// ids of exercises added during a session: they have no routine item behind them
const ADDED = 'w:';

async function readEdits(db: SQLiteDatabase, sessionId: string): Promise<PlanEdits> {
  const r = await db.getFirstAsync<{ plan_edits: string | null }>('select plan_edits from workout_sessions where id = ?', sessionId);
  return { ...NO_EDITS, ...(r?.plan_edits ? JSON.parse(r.plan_edits) : {}) };
}

async function changeEdits(db: SQLiteDatabase, sessionId: string, fn: (e: PlanEdits) => void) {
  const e = await readEdits(db, sessionId);
  fn(e);
  await db.runAsync('update workout_sessions set plan_edits = ? where id = ?', JSON.stringify(e), sessionId);
}

export const hasEdits = (e: PlanEdits) =>
  e.added.length > 0 || Object.keys(e.replaced).length > 0 || Object.keys(e.extra).length > 0 || Object.keys(e.mods ?? {}).length > 0;

async function planHas(db: SQLiteDatabase, sessionId: string, exerciseId: string) {
  const w = await getWorkout(db, sessionId);
  return !!w?.plan.some((p) => p.exercise_id === exerciseId);
}

const alreadyIn = () => tr('Cet exercice est déjà dans la séance : ajoute-lui plutôt une série.', 'This exercise is already in the workout: add a set to it instead.');

export async function addToWorkout(db: SQLiteDatabase, sessionId: string, exerciseId: string, phase: Phase) {
  if (await planHas(db, sessionId, exerciseId)) throw new Error(alreadyIn());
  await changeEdits(db, sessionId, (e) => {
    e.added.push({ id: ADDED + uuid(), exercise_id: exerciseId, phase });
  });
}

export async function replaceInWorkout(db: SQLiteDatabase, sessionId: string, itemId: string, exerciseId: string) {
  if (await planHas(db, sessionId, exerciseId)) throw new Error(alreadyIn());
  await changeEdits(db, sessionId, (e) => {
    const added = e.added.find((a) => a.id === itemId);
    if (added) added.exercise_id = exerciseId;
    else e.replaced[itemId] = exerciseId;
  });
}

export const skipInWorkout = (db: SQLiteDatabase, sessionId: string, itemId: string) =>
  changeEdits(db, sessionId, (e) => {
    if (!e.skipped.includes(itemId)) e.skipped.push(itemId);
  });

export const addSetInWorkout = (db: SQLiteDatabase, sessionId: string, itemId: string) =>
  changeEdits(db, sessionId, (e) => {
    e.extra[itemId] = Math.min(10, (e.extra[itemId] ?? 0) + 1);
  });

export const modInWorkout = (db: SQLiteDatabase, sessionId: string, itemId: string, mod: ItemMod) =>
  changeEdits(db, sessionId, (e) => {
    e.mods = { ...e.mods, [itemId]: mod };
  });

export const startClock = (db: SQLiteDatabase, sessionId: string) =>
  changeEdits(db, sessionId, (e) => {
    e.clock = Date.now();
  });

// Copies the session's changes into its routine: swaps, added exercises, extra sets and how each is done. Skips are a one-off.
export async function keepEditsInRoutine(db: SQLiteDatabase, sessionId: string) {
  const w = await db.getFirstAsync<{ routine_id: string | null }>('select routine_id from workout_sessions where id = ?', sessionId);
  if (!w?.routine_id) return;
  const e = await readEdits(db, sessionId);
  for (const [itemId, exerciseId] of Object.entries(e.replaced)) {
    const dup = await db.getFirstAsync('select 1 from routine_items where routine_id = ? and exercise_id = ?', w.routine_id, exerciseId);
    const ex = await db.getFirstAsync<Exercise>('select * from exercises where id = ?', exerciseId);
    const it = await db.getFirstAsync<RoutineItem>('select * from routine_items where id = ?', itemId);
    if (dup || !ex || !it) continue;
    // another unit means other numbers: take the default range for the new exercise
    const d = it.unit === ex.default_unit ? it : defaultItem(ex, undefined, true, it.phase);
    await db.runAsync(
      'update routine_items set exercise_id = ?, unit = ?, target_min = ?, target_max = ? where id = ?',
      exerciseId, ex.default_unit, d.target_min, d.target_max, itemId,
    );
  }
  for (const [itemId, n] of Object.entries(e.extra)) {
    if (!itemId.startsWith(ADDED)) await db.runAsync('update routine_items set sets_max = min(20, sets_max + ?) where id = ?', n, itemId);
  }
  const applyMod = (itemId: string, m: ItemMod | undefined) =>
    m && db.runAsync('update routine_items set resistance = ?, load_kg = ?, style = ?, eccentric = ?, band = ? where id = ?', m.resistance, m.load_kg, m.style, m.eccentric, m.band ?? null, itemId);
  for (const [itemId, m] of Object.entries(e.mods ?? {})) if (!itemId.startsWith(ADDED)) await applyMod(itemId, m);
  for (const a of e.added) {
    try {
      const id = await addItem(db, w.routine_id, a.exercise_id, a.phase);
      if (e.extra[a.id]) await db.runAsync('update routine_items set sets_max = min(20, sets_max + ?) where id = ?', e.extra[a.id], id);
      await applyMod(id, e.mods?.[a.id]);
    } catch {
      // already in the routine
    }
  }
  await db.runAsync('update workout_sessions set plan_edits = null where id = ?', sessionId);
}

// A free session becomes a routine of its own: an empty routine, then the session's exercises
// copied in like any kept change. The session is linked to it so the history shows where it came from.
export async function saveSessionAsRoutine(db: SQLiteDatabase, sessionId: string, name: string) {
  const routineId = await newRoutine(db, name);
  await db.runAsync('update workout_sessions set routine_id = ?, routine_name = ? where id = ?', routineId, name, sessionId);
  await keepEditsInRoutine(db, sessionId);
  return routineId;
}

// 1, 2, 3 … top … 3, 2, 1. Timed exercises keep their sets: a pyramid of seconds makes little sense.
export function pyramidLadder(item: Pick<PlanItem, 'unit' | 'next_target' | 'sets_max'>): number[] {
  if (item.unit === 'seconds') return Array<number>(item.sets_max).fill(item.next_target);
  const top = Math.max(1, item.next_target);
  return [...Array(top).keys()].map((k) => k + 1).concat([...Array(top - 1).keys()].map((k) => top - 1 - k));
}

export const isMainPhase = (p: Phase) => p === 'skill' || p === 'strength';

export async function getWorkout(db: SQLiteDatabase, sessionId: string) {
  const session = await db.getFirstAsync<{ id: string; routine_id: string | null; routine_name: string; status: string; started_at: string; ended_at: string | null; xp_earned: number; notes: string | null; pain: string | null }>(
    'select * from workout_sessions where id = ?',
    sessionId,
  );
  if (!session) return null;
  const { routine, items: routineItems } = session.routine_id ? await getRoutineWithItems(db, session.routine_id) : { routine: null, items: [] };
  const format: RoutineFormat = routine?.format ?? 'sets';
  const minutes = routine?.format_minutes ?? 10;
  const edits = await readEdits(db, sessionId);
  const exIds = [...Object.values(edits.replaced), ...edits.added.map((a) => a.exercise_id)];
  const exRows = exIds.length
    ? await db.getAllAsync<Exercise>(`select * from exercises where id in (${exIds.map(() => '?').join(',')})`, ...exIds)
    : [];
  const exById = new Map(exRows.map((e) => [e.id, e]));
  const order: Phase[] = ['warmup', 'skill', 'strength', 'cooldown'];
  const items = [
    ...routineItems.map((i) => {
      const ex = exById.get(edits.replaced[i.id]);
      if (!ex) return i;
      const d = ex.default_unit === i.unit ? i : defaultItem(ex, undefined, true, i.phase);
      return { ...i, exercise_id: ex.id, exercise_name: ex.name, unit: ex.default_unit, target_min: d.target_min, target_max: d.target_max };
    }),
    ...edits.added.flatMap((a) => {
      const ex = exById.get(a.exercise_id);
      if (!ex) return [];
      return [{ ...defaultItem(ex, undefined, true, a.phase), id: a.id, routine_id: session.routine_id ?? '', position: 999, exercise_name: ex.name, category: ex.category }];
    }),
  ]
    .map((i) => (edits.mods?.[i.id] ? { ...i, ...edits.mods[i.id] } : i))
    .sort((a, b) => order.indexOf(a.phase) - order.indexOf(b.phase));
  const progress = await db.getAllAsync<{ exercise_id: string; next_target: number | null; next_load: number | null; next_bumped: number | null; updated_at: string }>(
    'select exercise_id, next_target, next_load, next_bumped, updated_at from exercise_progress',
  );
  const next = new Map(progress.map((p) => [p.exercise_id, p.next_target]));
  const bumped = new Map(progress.map((p) => [p.exercise_id, p.next_bumped ?? 0]));
  const nextLoad = new Map(progress.map((p) => [p.exercise_id, p.next_load]));
  const older = new Set(progress.filter((p) => routine?.source === 'imported' && p.updated_at < routine.created_at!).map((p) => p.exercise_id));
  // deload week of the program this session belongs to: half the sets, same targets
  const ctx = await db.getFirstAsync<{ start_date: string | null; deload_every_weeks: number | null; scheduled_on: string }>(
    `select j.start_date, j.deload_every_weeks, p.scheduled_on from workout_sessions w
     join planned_sessions p on p.id = w.planned_session_id join journeys j on j.id = p.journey_id where w.id = ?`,
    sessionId,
  );
  const week = ctx?.start_date ? Math.floor(daysBetween(ctx.start_date, ctx.scheduled_on) / 7) + 1 : 0;
  const deload = !!ctx?.deload_every_weeks && week > 0 && week % ctx.deload_every_weeks === 0;
  const logs = await db.getAllAsync<LoggedSet>(
    'select exercise_id, routine_item_id, set_no, value, unit, rpe, load_kg from set_logs where workout_session_id = ? order by logged_at',
    sessionId,
  );
  const main = items.filter((i) => isMainPhase(i.phase));
  const plan: PlanItem[] = items.flatMap((i) => {
    let planned = (deload ? Math.max(1, Math.ceil(i.sets_max / 2)) : i.sets_max) + (edits.extra[i.id] ?? 0);
    // EMOM: each exercise gets its share of the minutes; AMRAP: rounds until the time is up
    if (format === 'emom' && isMainPhase(i.phase)) {
      const k = main.indexOf(i);
      planned = Math.floor(minutes / main.length) + (k < minutes % main.length ? 1 : 0);
    }
    if (format === 'amrap' && isMainPhase(i.phase)) planned = 50;
    // skipped: keep only the sets already done, or drop the exercise
    const done = logs.filter((s) => s.exercise_id === i.exercise_id).length;
    const sets = edits.skipped.includes(i.id) ? done : planned;
    if (sets === 0) return [];
    const fresh = older.has(i.exercise_id) && !edits.replaced[i.id] && !i.id.startsWith(ADDED);
    // weighted or assisted items start from the load the progression reached last time
    const loaded = i.resistance === 'weight' || i.resistance === 'counterweight';
    const load = loaded && !fresh ? (nextLoad.get(i.exercise_id) ?? i.load_kg) : i.load_kg;
    // a missed session can bring the target under the range (see restartFrom)
    let target = clamp((fresh ? null : next.get(i.exercise_id)) ?? i.target_min, 1, i.target_max);
    let raised = format === 'sets' && !fresh ? (bumped.get(i.exercise_id) ?? 0) : 0;
    // every set already raised (fewer sets in the routine, or a single set): the whole target moves up
    if (raised > 0 && raised >= i.sets_max) {
      target = Math.min(i.target_max, target + 1);
      raised = 0;
    }
    // uneven targets only in classic sets, below the top of the range
    const bumpable = format === 'sets' && target < i.target_max;
    return [{
      ...i,
      load_kg: load,
      sets_max: sets,
      sets_min: format === 'emom' && isMainPhase(i.phase) ? sets : Math.min(i.sets_min, sets),
      next_target: target,
      next_bumped: bumpable ? raised : 0,
      bump_sets: i.sets_max,
      fresh,
    }];
  });
  return { session, plan, sets: logs, deload, week, format, minutes, edits, practice: !!routine?.practice, bands: Object.fromEntries(routineItems.map((i) => [i.id, i.band])) };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

// `loadKg`: the load actually used for this set, when the user changed it in the player
export async function logSet(db: SQLiteDatabase, sessionId: string, item: PlanItem, setNo: number, value: number, rpe: number | null = null, loadKg?: number | null, target = setTarget(item, setNo)) {
  const kg = loadKg ?? item.load_kg;
  const load = item.resistance === 'weight' ? kg : item.resistance === 'counterweight' && kg != null ? -kg : null;
  await db.runAsync(
    `insert into set_logs (id, workout_session_id, routine_item_id, exercise_id, set_no, unit, target, value, load_kg, eccentric, rpe, logged_at, band)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     on conflict(workout_session_id, exercise_id, set_no) do update set value = excluded.value, rpe = excluded.rpe, load_kg = excluded.load_kg, band = excluded.band, logged_at = excluded.logged_at`,
    uuid(), sessionId, item.id.startsWith(ADDED) ? null : item.id, item.exercise_id, setNo, item.unit, target, value, load, item.eccentric, rpe, nowIso(),
    item.resistance === 'band' ? (item.band ?? tr('non précisé', 'not specified')) : null,
  );
}

export type Summary = {
  xp: number;
  sets: number;
  prs: { name: string; value: number; unit: string }[];
  // from / to: a number, or the targets set by set ("10/10/9") when they differ
  progressed: { name: string; from: number | string; to: number | string; unit: string }[];
  // one clean session: one more in a row moves it on
  atTop: { name: string; target: number; unit: string }[];
  // mastered at the top of its range: the summary offers a harder variation (or a higher range)
  mastered: { exerciseId: string; name: string; nextName: string | null }[];
  // no progress for several sessions in a row: the coach suggests a lighter session or a variation
  stalled: { exerciseId: string; name: string; sessions: number }[];
  unlocks: Unlock[];
};

// One transaction: closes the session, applies progression, records PRs, XP and coach tiers.
export async function finishWorkout(db: SQLiteDatabase, sessionId: string): Promise<Summary> {
  const data = await getWorkout(db, sessionId);
  if (!data) throw new Error(tr('Séance introuvable', 'Workout not found'));
  const summary: Summary = { xp: 0, sets: data.sets.length, prs: [], progressed: [], atTop: [], mastered: [], stalled: [], unlocks: [] };

  await db.withTransactionAsync(async () => {
    // guard: finishing twice must not award XP twice
    const res = await db.runAsync("update workout_sessions set status = 'finished', ended_at = ? where id = ? and status = 'in_progress'", nowIso(), sessionId);
    if (res.changes === 0) return;
    const t = nowIso();

    for (const item of data.plan) {
      const logged = data.sets.filter((s) => s.exercise_id === item.exercise_id);
      const values = logged.map((s) => s.value);
      if (values.length === 0) continue;
      // warm-up and cool-down sets prepare or relax: they move no target and set no record
      if (item.phase === 'warmup' || item.phase === 'cooldown') continue;
      // practice session (technique, mobility): the targets stay where the main sessions left them
      if (data.practice) {
        await db.runAsync('update exercise_progress set last_done_at = ? where exercise_id = ?', t, item.exercise_id);
        continue;
      }

      // ---- progression: rep-range rule (architecture.md)
      const p = item.fresh
        ? null
        : await db.getFirstAsync<{ streak_success: number; streak_fail: number; stall_sessions: number }>(
            'select streak_success, streak_fail, stall_sessions from exercise_progress where exercise_id = ?',
            item.exercise_id,
          );
      // classic sets can differ after a miss (10/10/9); the other formats keep one target for every set
      const perSet = data.format === 'sets' || !isMainPhase(item.phase);
      let next = item.next_target;
      let bumps = item.next_bumped;
      let success = p?.streak_success ?? 0;
      let fail = p?.streak_fail ?? 0;
      // AMRAP rounds have no per-set target to beat (records only); a pyramid succeeds when the whole ladder is done
      const easyEnough = logged.every((s) => s.rpe == null || s.rpe <= 8);
      const hit =
        data.format === 'amrap' && isMainPhase(item.phase)
          ? false
          : data.format === 'pyramid' && isMainPhase(item.phase)
            ? values.length >= pyramidLadder(item).length && easyEnough
            : values.length >= item.sets_min && logged.every((s) => s.value >= (perSet ? setTarget(item, s.set_no) : item.next_target)) && easyEnough;
      // pyramid and AMRAP sets are meant to be under the targets: they never count as a miss
      const graded = !((data.format === 'pyramid' || data.format === 'amrap') && isMainPhase(item.phase));
      let mastered = false;
      let loadStepped = false;
      // weighted / assisted: the load actually used (heaviest added weight, lightest assistance)
      const weighted = item.resistance === 'weight';
      const assisted = item.resistance === 'counterweight';
      const loads = logged.map((s) => s.load_kg).filter((v): v is number => v != null);
      let usedLoad: number | null = weighted
        ? loads.length
          ? Math.max(...loads)
          : item.load_kg
        : assisted
          ? loads.length
            ? Math.min(...loads.map((v) => -v))
            : item.load_kg
          : null;
      if (hit) {
        fail = 0;
        success += 1;
        if (next < item.target_max) {
          // clean twice in a row: one more on every set (9/9/9 -> 10/10/10, and 10/10/9 -> 10/10/10)
          if (success >= CLEAN_SESSIONS) {
            next += 1;
            bumps = 0;
            success = 0;
          }
        } else {
          // no assistance left: the bodyweight version is mastered, nothing more to remove
          if (success >= CLEAN_SESSIONS && (weighted || (assisted && (usedLoad ?? 0) > 0)) && usedLoad != null) {
            // top of the range twice: more weight (or less help), reps start again from the bottom
            const before = usedLoad;
            usedLoad = weighted ? before + 2.5 : Math.max(0, before - 2.5);
            next = item.target_min;
            bumps = 0;
            success = 0;
            summary.progressed.push({ name: item.exercise_name, from: before, to: usedLoad, unit: weighted ? 'kg' : tr('kg d’aide', 'kg of assistance') });
            loadStepped = true;
          } else if (success >= CLEAN_SESSIONS) mastered = true;
        }
      } else if (graded) {
        // the clean sessions must be in a row
        success = 0;
        // short of the targets: next time starts from what was actually done
        const planned = logged.reduce((a, s) => a + (perSet ? setTarget(item, s.set_no) : item.next_target), 0);
        const restart = restartFrom(values, perSet ? item.bump_sets - 1 : 0);
        if (restart.target * values.length + restart.bumps < planned) {
          next = restart.target;
          bumps = restart.bumps;
          fail = 0;
        }
      }
      const span = Math.max(1, item.target_max - item.target_min);
      const mastery = mastered ? 5 : Math.max(0, Math.min(4, Math.round((4 * (next - item.target_min)) / span)));
      await db.runAsync(
        `insert into exercise_progress (exercise_id, mastery, is_mastered, next_sets, next_target, next_bumped, next_load, streak_success, streak_fail, last_done_at, updated_at)
         values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         on conflict(exercise_id) do update set mastery = excluded.mastery, is_mastered = max(is_mastered, excluded.is_mastered),
           next_target = excluded.next_target, next_bumped = excluded.next_bumped, next_load = coalesce(excluded.next_load, next_load), streak_success = excluded.streak_success,
           streak_fail = excluded.streak_fail, last_done_at = excluded.last_done_at, updated_at = excluded.updated_at`,
        item.exercise_id, mastery, mastered ? 1 : 0, item.sets_max, next, bumps, usedLoad, success, fail, t, t,
      );
      const targetMoved = next !== item.next_target || bumps !== item.next_bumped;
      if (hit && success === 1 && !loadStepped && !mastered) {
        summary.atTop.push({ name: item.exercise_name, target: next, unit: item.unit });
      }
      if (!loadStepped && targetMoved) {
        const sets = item.bump_sets;
        const shown = (target: number, b: number) => (perSet && sets > 1 && (b > 0 || item.next_bumped > 0) ? targetsLabel({ unit: item.unit, next_target: target, next_bumped: b }, sets) : target);
        const from = shown(item.next_target, item.next_bumped);
        let to = shown(next, bumps);
        // 10/10/9 -> 10/10/10 reads better than 10/10/9 -> 10
        if (typeof from === 'string' && typeof to === 'number') to = Array(sets).fill(to).join('/');
        summary.progressed.push({ name: item.exercise_name, from, to, unit: item.unit });
      }
      // offered again every session at the top until the user switches or declines (declining raises the range)
      if (mastered && !summary.mastered.some((m) => m.exerciseId === item.exercise_id)) {
        const harder = await db.getFirstAsync<{ id: string; name: string }>(
          'select e.id, e.name from exercise_progressions p join exercises e on e.id = p.harder_id where p.easier_id = ? order by e.difficulty limit 1',
          item.exercise_id,
        );
        summary.mastered.push({ exerciseId: item.exercise_id, name: item.exercise_name, nextName: harder?.name ?? null });
        await addMessage(db, {
          kind: 'congrats',
          rule: `mastered:${item.exercise_id}:${item.target_max}`,
          title: tr(`${item.exercise_name} : maîtrisé`, `${item.exercise_name}: mastered`),
          body: harder
            ? tr(`Haut de la fourchette deux séances de suite. Passer à « ${harder.name} » ou continuer à monter ?`, `Top of the range two sessions in a row. Switch to “${harder.name}” or keep going up?`)
            : tr('Haut de la fourchette deux séances de suite. Tu peux monter la fourchette.', 'Top of the range two sessions in a row. You can raise the range.'),
          action: { label: tr('Voir l’exercice', 'See the exercise'), route: `/exercise/${item.exercise_id}`, offer: item.exercise_id },
        });
      }

      // ---- personal record (best single set)
      const best = Math.max(...values);
      const metric = item.unit;
      const prev = await db.getFirstAsync<{ v: number | null }>('select max(value) as v from personal_records where exercise_id = ? and metric = ?', item.exercise_id, metric);
      const record = prev?.v == null || best > prev.v;
      if (record) {
        await db.runAsync('insert into personal_records (id, exercise_id, metric, value, achieved_at) values (?, ?, ?, ?, ?)', uuid(), item.exercise_id, metric, best, t);
        if (prev?.v != null) summary.prs.push({ name: item.exercise_name, value: best, unit: metric });
      }

      // ---- stagnation: no higher target, load, record or top-of-range session for STALL_AFTER sessions
      const moved = targetMoved || loadStepped || mastered || record || (hit && success > 0);
      const stall = moved ? 0 : (p?.stall_sessions ?? 0) + 1;
      await db.runAsync('update exercise_progress set stall_sessions = ? where exercise_id = ?', stall, item.exercise_id);
      if (stall >= STALL_AFTER && stall % STALL_AFTER === 0) {
        summary.stalled.push({ exerciseId: item.exercise_id, name: item.exercise_name, sessions: stall });
        await addMessage(db, {
          kind: 'warning',
          rule: `stall:${item.exercise_id}:${t.slice(0, 10)}`,
          title: tr(`${item.exercise_name} : ça stagne`, `${item.exercise_name}: stalling`),
          body: tr(
            `Aucun progrès depuis ${stall} séances. Une séance plus légère aide souvent à repartir ; sinon, change de variante quelques semaines.`,
            `No progress for ${stall} sessions. A lighter session often gets things moving again; otherwise switch to a variation for a few weeks.`,
          ),
          action: { label: tr('Voir les variantes', 'See variations'), route: `/exercise/${item.exercise_id}`, stall: item.exercise_id },
        });
      }
      // ---- load record: heaviest added weight on a set that reached the bottom of the range
      if (weighted) {
        const heavy = logged.filter((s) => (s.load_kg ?? 0) > 0 && s.value >= item.target_min).map((s) => s.load_kg!);
        if (heavy.length) {
          const kg = Math.max(...heavy);
          const prevKg = await db.getFirstAsync<{ v: number | null }>(
            "select max(value) as v from personal_records where exercise_id = ? and metric = 'load_kg'",
            item.exercise_id,
          );
          if (prevKg?.v == null || kg > prevKg.v) {
            await db.runAsync("insert into personal_records (id, exercise_id, metric, value, achieved_at) values (?, ?, 'load_kg', ?, ?)", uuid(), item.exercise_id, kg, t);
            if (prevKg?.v != null) summary.prs.push({ name: tr(`${item.exercise_name} lesté`, `Weighted ${item.exercise_name}`), value: kg, unit: 'kg' });
          }
        }
      }
    }

    // ---- planned session, coach, XP
    await db.runAsync(
      "update planned_sessions set status = 'done' where id = (select planned_session_id from workout_sessions where id = ?)",
      sessionId,
    );
    summary.unlocks = await evaluateAfterWorkout(db, sessionId);
    const xp = 50 + 5 * data.sets.length + 20 * summary.prs.length + 30 * summary.mastered.length + 100 * summary.unlocks.length;
    summary.xp = xp;
    await db.runAsync("insert into xp_events (id, amount, reason, ref_id, created_at) values (?, ?, 'session', ?, ?)", uuid(), xp - 100 * summary.unlocks.length, sessionId, t);
    await db.runAsync('update workout_sessions set xp_earned = ? where id = ?', xp, sessionId);
    await db.runAsync(
      `update profile set xp = (select coalesce(sum(amount), 0) from xp_events),
         level = cast((sqrt((select coalesce(sum(amount), 0) from xp_events) / 100.0)) as integer) + 1, updated_at = ? where id = 1`,
      t,
    );
    if (summary.prs.length) {
      await addMessage(db, {
        kind: 'congrats',
        rule: `pr:${sessionId}`,
        title: summary.prs.length > 1 ? tr(`${summary.prs.length} nouveaux records`, `${summary.prs.length} new records`) : tr('Nouveau record', 'New record'),
        body: summary.prs.map((r) => `${r.name} : ${r.value} ${r.unit === 'seconds' ? 's' : r.unit === 'kg' ? 'kg' : tr('rép.', 'reps')}`).join(' · '),
      });
    }
  });
  await db.runAsync('update workout_sessions set summary = ? where id = ?', JSON.stringify(summary), sessionId);
  return summary;
}

const STALL_AFTER = 3;

// Accepting the coach's "lighter session": targets go back two steps (load down ~10 %), the counter restarts.
export async function easeStalled(db: SQLiteDatabase, exerciseId: string) {
  const items = await db.getAllAsync<{ unit: 'reps' | 'seconds'; target_min: number }>(
    "select i.unit, i.target_min from routine_items i join routines r on r.id = i.routine_id where i.exercise_id = ? and r.is_archived = 0",
    exerciseId,
  );
  const unit = items[0]?.unit ?? 'reps';
  const floor = items.length ? Math.min(...items.map((i) => i.target_min)) : 1;
  const step = unit === 'seconds' ? 5 : 1;
  await db.runAsync(
    `update exercise_progress set next_target = max(?, coalesce(next_target, ?) - ?),
       next_load = case when next_load > 0 then round(next_load * 0.9 / 2.5) * 2.5 when next_load < 0 then next_load else next_load end,
       next_bumped = 0, stall_sessions = 0, streak_success = 0, streak_fail = 0, updated_at = ? where exercise_id = ?`,
    floor, floor, 2 * step, nowIso(), exerciseId,
  );
  await db.runAsync("update coach_messages set status = 'read' where rule like ? and status = 'new'", `stall:${exerciseId}:%`);
}

export const placeLabel = (p: Place) => (p === 'home' ? tr('Chez moi', 'At home') : tr('Chez ma copine', 'At my girlfriend’s'));

export const PAIN_AREAS = ['shoulders', 'elbows', 'wrists', 'back', 'knees', 'other'] as const;
export type PainArea = (typeof PAIN_AREAS)[number];
export const painLabel = (a: PainArea) =>
  ({
    shoulders: tr('Épaules', 'Shoulders'),
    elbows: tr('Coudes', 'Elbows'),
    wrists: tr('Poignets', 'Wrists'),
    back: tr('Dos', 'Back'),
    knees: tr('Genoux', 'Knees'),
    other: tr('Autre', 'Other'),
  })[a];
const PAIN_REPEAT = 3; // sore in this many of the last 5 sessions -> the coach speaks up

// pain: null = not answered, [] = no pain (saved as an empty text)
export async function saveSessionNotes(db: SQLiteDatabase, sessionId: string, notes: string, pain: PainArea[] | null, fatigue: number | null) {
  await db.runAsync('update workout_sessions set notes = ?, pain = ?, fatigue = ? where id = ?', notes.trim() || null, pain?.join(',') ?? null, fatigue, sessionId);
  const recent = await db.getAllAsync<{ pain: string | null }>(
    "select pain from workout_sessions where status = 'finished' order by started_at desc limit 5",
  );
  for (const area of pain ?? []) {
    const n = recent.filter((r) => r.pain?.split(',').includes(area)).length;
    if (n < PAIN_REPEAT) continue;
    await addMessage(db, {
      kind: 'warning',
      rule: `pain:${area}:${localDate()}`,
      title: tr(`${painLabel(area)} : douleur qui revient`, `${painLabel(area)}: pain keeps coming back`),
      body: tr(
        `Noté ${n} fois sur tes 5 dernières séances. Allège les exercices qui sollicitent cette zone, soigne l’échauffement, et si ça persiste, consulte un professionnel de santé.`,
        `Noted ${n} times in your last 5 sessions. Ease off the exercises that load this area, warm up carefully, and if it persists, see a health professional.`,
      ),
    });
  }
}

export async function abandonWorkout(db: SQLiteDatabase, sessionId: string) {
  await db.runAsync("update workout_sessions set status = 'abandoned', ended_at = ? where id = ? and status = 'in_progress'", nowIso(), sessionId);
}

export async function history(db: SQLiteDatabase, limit = 30) {
  return db.getAllAsync<{ id: string; routine_name: string; started_at: string; ended_at: string | null; xp_earned: number; sets: number }>(
    `select w.id, w.routine_name, w.started_at, w.ended_at, w.xp_earned, (select count(*) from set_logs where workout_session_id = w.id) as sets
     from workout_sessions w where w.status = 'finished' order by w.started_at desc limit ?`,
    limit,
  );
}

export async function personalRecords(db: SQLiteDatabase) {
  return db.getAllAsync<{ exercise_id: string; name: string; metric: string; value: number; achieved_at: string }>(
    `select p.exercise_id, e.name, p.metric, max(p.value) as value, max(p.achieved_at) as achieved_at
     from personal_records p join exercises e on e.id = p.exercise_id group by p.exercise_id, p.metric order by achieved_at desc`,
  );
}

export async function weekStats(db: SQLiteDatabase) {
  return db.getFirstAsync<{ sessions: number; sets: number }>(
    `select count(distinct w.id) as sessions, count(s.id) as sets from workout_sessions w left join set_logs s on s.workout_session_id = w.id
     where w.status = 'finished' and w.started_at >= ?`,
    localDate(new Date(Date.now() - 6 * 86400000)),
  );
}
