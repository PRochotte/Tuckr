import type { SQLiteDatabase } from 'expo-sqlite';

import { evaluateAfterWorkout, addMessage, type Unlock } from '@/coach/engine';
import { getRoutineWithItems } from './programs';
import type { RoutineItem } from './types';
import { daysBetween, localDate, nowIso, uuid } from './util';
import { t as tr } from '@/i18n';

export type PlanItem = RoutineItem & { exercise_name: string; next_target: number };
// load_kg: added weight (> 0) or assistance (< 0) actually used for the set
export type LoggedSet = { exercise_id: string; routine_item_id: string | null; set_no: number; value: number; unit: 'reps' | 'seconds'; rpe: number | null; load_kg: number | null };

export async function startWorkout(db: SQLiteDatabase, opts: { routineId: string; plannedSessionId?: string | null }): Promise<string> {
  // resume an unfinished session for the same routine instead of opening a second one
  const open = await db.getFirstAsync<{ id: string }>(
    "select id from workout_sessions where status = 'in_progress' and routine_id = ? order by started_at desc limit 1",
    opts.routineId,
  );
  if (open) return open.id;
  const { routine } = await getRoutineWithItems(db, opts.routineId);
  const id = uuid();
  await db.runAsync(
    "insert into workout_sessions (id, planned_session_id, routine_id, routine_name, started_at, status) values (?, ?, ?, ?, ?, 'in_progress')",
    id, opts.plannedSessionId ?? null, opts.routineId, routine?.name ?? tr('Séance', 'Workout'), nowIso(),
  );
  return id;
}

export async function getWorkout(db: SQLiteDatabase, sessionId: string) {
  const session = await db.getFirstAsync<{ id: string; routine_id: string | null; routine_name: string; status: string; started_at: string; ended_at: string | null; xp_earned: number }>(
    'select * from workout_sessions where id = ?',
    sessionId,
  );
  if (!session) return null;
  const { items } = session.routine_id ? await getRoutineWithItems(db, session.routine_id) : { items: [] };
  const progress = await db.getAllAsync<{ exercise_id: string; next_target: number | null; next_load: number | null }>(
    'select exercise_id, next_target, next_load from exercise_progress',
  );
  const next = new Map(progress.map((p) => [p.exercise_id, p.next_target]));
  const nextLoad = new Map(progress.map((p) => [p.exercise_id, p.next_load]));
  // deload week of the program this session belongs to: half the sets, same targets
  const ctx = await db.getFirstAsync<{ start_date: string | null; deload_every_weeks: number | null; scheduled_on: string }>(
    `select j.start_date, j.deload_every_weeks, p.scheduled_on from workout_sessions w
     join planned_sessions p on p.id = w.planned_session_id join journeys j on j.id = p.journey_id where w.id = ?`,
    sessionId,
  );
  const week = ctx?.start_date ? Math.floor(daysBetween(ctx.start_date, ctx.scheduled_on) / 7) + 1 : 0;
  const deload = !!ctx?.deload_every_weeks && week > 0 && week % ctx.deload_every_weeks === 0;
  const plan: PlanItem[] = items.map((i) => {
    const sets = deload ? Math.max(1, Math.ceil(i.sets_max / 2)) : i.sets_max;
    // weighted or assisted items start from the load the progression reached last time
    const loaded = i.resistance === 'weight' || i.resistance === 'counterweight';
    const load = loaded ? (nextLoad.get(i.exercise_id) ?? i.load_kg) : i.load_kg;
    return {
      ...i,
      load_kg: load,
      sets_max: sets,
      sets_min: Math.min(i.sets_min, sets),
      next_target: clamp(next.get(i.exercise_id) ?? i.target_min, i.target_min, i.target_max),
    };
  });
  const sets = await db.getAllAsync<LoggedSet>(
    'select exercise_id, routine_item_id, set_no, value, unit, rpe, load_kg from set_logs where workout_session_id = ? order by logged_at',
    sessionId,
  );
  return { session, plan, sets, deload, week };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

// `loadKg`: the load actually used for this set, when the user changed it in the player
export async function logSet(db: SQLiteDatabase, sessionId: string, item: PlanItem, setNo: number, value: number, rpe: number | null = null, loadKg?: number | null) {
  const kg = loadKg ?? item.load_kg;
  const load = item.resistance === 'weight' ? kg : item.resistance === 'counterweight' && kg != null ? -kg : null;
  await db.runAsync(
    `insert into set_logs (id, workout_session_id, routine_item_id, exercise_id, set_no, unit, target, value, load_kg, eccentric, rpe, logged_at)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     on conflict(workout_session_id, exercise_id, set_no) do update set value = excluded.value, rpe = excluded.rpe, load_kg = excluded.load_kg, logged_at = excluded.logged_at`,
    uuid(), sessionId, item.id, item.exercise_id, setNo, item.unit, item.next_target, value, load, item.eccentric, rpe, nowIso(),
  );
}

export type Summary = {
  xp: number;
  sets: number;
  prs: { name: string; value: number; unit: string }[];
  progressed: { name: string; from: number; to: number; unit: string }[];
  // at the top of the range once: one more successful session moves it on
  atTop: { name: string; target: number; unit: string; weighted: boolean }[];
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

      // ---- progression: rep-range rule (architecture.md)
      const p = await db.getFirstAsync<{ next_target: number | null; streak_success: number; streak_fail: number; mastery: number; stall_sessions: number }>(
        'select next_target, streak_success, streak_fail, mastery, stall_sessions from exercise_progress where exercise_id = ?',
        item.exercise_id,
      );
      const step = item.unit === 'seconds' ? 5 : 1;
      let next = item.next_target;
      let success = p?.streak_success ?? 0;
      let fail = p?.streak_fail ?? 0;
      const hit = values.length >= item.sets_min && values.every((v) => v >= item.next_target) && logged.every((s) => s.rpe == null || s.rpe <= 8);
      const missed = values.some((v) => v < item.target_min);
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
        if (next < item.target_max) {
          next = Math.min(item.target_max, next + step);
          success = 0;
        } else {
          success += 1;
          // no assistance left: the bodyweight version is mastered, nothing more to remove
          if (success >= 2 && (weighted || (assisted && (usedLoad ?? 0) > 0)) && usedLoad != null) {
            // top of the range twice: more weight (or less help), reps start again from the bottom
            const before = usedLoad;
            usedLoad = weighted ? before + 2.5 : Math.max(0, before - 2.5);
            next = item.target_min;
            success = 0;
            summary.progressed.push({ name: item.exercise_name, from: before, to: usedLoad, unit: weighted ? 'kg' : tr('kg d’aide', 'kg of assistance') });
            loadStepped = true;
          } else if (success >= 2) mastered = true;
        }
      } else if (missed) {
        success = 0;
        fail += 1;
        if (fail >= 2) {
          next = Math.max(item.target_min, next - step);
          fail = 0;
        }
      }
      const span = Math.max(1, item.target_max - item.target_min);
      const mastery = mastered ? 5 : Math.min(4, Math.round((4 * (next - item.target_min)) / span));
      await db.runAsync(
        `insert into exercise_progress (exercise_id, mastery, is_mastered, next_sets, next_target, next_load, streak_success, streak_fail, last_done_at, updated_at)
         values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         on conflict(exercise_id) do update set mastery = excluded.mastery, is_mastered = max(is_mastered, excluded.is_mastered),
           next_target = excluded.next_target, next_load = coalesce(excluded.next_load, next_load), streak_success = excluded.streak_success,
           streak_fail = excluded.streak_fail, last_done_at = excluded.last_done_at, updated_at = excluded.updated_at`,
        item.exercise_id, mastery, mastered ? 1 : 0, item.sets_max, next, usedLoad, success, fail, t, t,
      );
      if (hit && success === 1 && !loadStepped && !mastered) {
        summary.atTop.push({ name: item.exercise_name, target: next, unit: item.unit, weighted: (weighted || assisted) && usedLoad != null && usedLoad > 0 });
      }
      if (!loadStepped && next !== item.next_target) summary.progressed.push({ name: item.exercise_name, from: item.next_target, to: next, unit: item.unit });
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
      const moved = next !== item.next_target || loadStepped || mastered || record || (hit && success > 0);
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
       stall_sessions = 0, streak_success = 0, streak_fail = 0, updated_at = ? where exercise_id = ?`,
    floor, floor, 2 * step, nowIso(), exerciseId,
  );
  await db.runAsync("update coach_messages set status = 'read' where rule like ? and status = 'new'", `stall:${exerciseId}:%`);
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
