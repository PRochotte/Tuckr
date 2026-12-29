import type { SQLiteDatabase } from 'expo-sqlite';

import type { Criterion, TierRow } from '@/coach/engine';
import { BASE_TRACKS } from '@/db/catalog/tracks';
import type { Exercise, Journey, Phase, PlannedSession, Routine, RoutineItem } from './types';
import { addDays, daysBetween, localDate, nowIso, uuid, weekday } from './util';
import { t as tr } from '@/i18n';

export type ItemDraft = Omit<RoutineItem, 'id' | 'routine_id' | 'position'>;

// `canLoad`: the user has something to add weight with (belt, vest, dumbbells). A weighted tier without it
// falls back to bodyweight with a higher rep range.
export function defaultItem(
  ex: Pick<Exercise, 'id' | 'default_unit' | 'category'> & { difficulty?: number },
  crit?: Criterion,
  canLoad = true,
  phase: Phase = 'strength',
): ItemDraft {
  const seconds = ex.default_unit === 'seconds';
  const weighted = !!crit?.load && canLoad;
  // without a criterion, harder exercises get shorter ranges (a one-arm negative is not done for 10)
  const d = ex.difficulty ?? 5;
  const fallback = seconds ? (d >= 8 ? 10 : d >= 6 ? 20 : 30) : d >= 8 ? 5 : d >= 6 ? 8 : 10;
  const max = crit?.load && !canLoad ? crit.target * 3 : (crit?.target ?? fallback);
  const min = Math.max(1, Math.round(max * 0.6));
  const sets = crit?.sets ?? 3;
  // warm-up and cool-down: one easy round, short rests
  if (phase === 'warmup' || phase === 'cooldown') {
    const t = seconds ? (phase === 'warmup' ? 30 : 45) : 10;
    return {
      exercise_id: ex.id, superset_group: null, unit: ex.default_unit, sets_min: 1, sets_max: 1, target_min: t, target_max: t,
      rest_seconds: phase === 'warmup' ? 15 : 10, inner_rest_seconds: null, eccentric: 0, resistance: 'none', load_kg: null,
      rpe_target: null, notes: null, style: 'normal', phase,
    };
  }
  return {
    exercise_id: ex.id,
    superset_group: null,
    unit: ex.default_unit,
    sets_min: sets,
    sets_max: sets,
    target_min: min,
    target_max: Math.max(min, max),
    // technique work is short, fresh attempts: long rests
    rest_seconds: phase === 'skill' ? 150 : ex.category === 'strength' || ex.category === 'skill' ? 90 : 45,
    inner_rest_seconds: null,
    eccentric: 0,
    // start 10 kg under the tier goal: the load then climbs 2.5 kg at a time
    resistance: weighted ? 'weight' : 'none',
    load_kg: weighted ? Math.max(2.5, crit!.load! - 10) : null,
    rpe_target: null,
    notes: null,
    style: 'normal',
    phase,
  };
}

// Rough duration: work time per set + rest between sets.
export function estimateMinutes(items: Pick<RoutineItem, 'sets_max' | 'unit' | 'target_max' | 'rest_seconds'>[]) {
  const secs = items.reduce((sum, i) => {
    const work = i.unit === 'seconds' ? i.target_max : i.target_max * 3;
    return sum + i.sets_max * (work + i.rest_seconds);
  }, 0);
  return Math.max(5, Math.round(secs / 60));
}

export async function createRoutine(db: SQLiteDatabase, name: string, source: Routine['source'], items: ItemDraft[], description?: string) {
  const id = uuid();
  const t = nowIso();
  await db.runAsync(
    'insert into routines (id, name, description, source, est_minutes, created_at, updated_at) values (?, ?, ?, ?, ?, ?, ?)',
    id, name, description ?? null, source, estimateMinutes(items), t, t,
  );
  for (const [i, it] of items.entries()) {
    await db.runAsync(
      `insert into routine_items (id, routine_id, position, exercise_id, superset_group, unit, sets_min, sets_max, target_min, target_max,
         rest_seconds, inner_rest_seconds, eccentric, resistance, load_kg, rpe_target, notes, style, phase, band)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      uuid(), id, i, it.exercise_id, it.superset_group, it.unit, it.sets_min, it.sets_max, it.target_min, it.target_max,
      it.rest_seconds, it.inner_rest_seconds, it.eccentric, it.resistance, it.load_kg, it.rpe_target, it.notes, it.style ?? 'normal',
      it.phase ?? 'strength', it.band ?? null,
    );
  }
  return id;
}

export type GenerateParams = { weekdays: number[]; minutes: number; weeks?: number; name?: string; locationId?: string | null };

// Exercises doable with a location's equipment (default location when none is given).
// Each equipment group of an exercise needs at least one of its alternatives at the location.
export async function availableAt(db: SQLiteDatabase, locationId: string | null): Promise<Set<string>> {
  const loc = locationId ?? (await db.getFirstAsync<{ id: string }>('select id from locations where is_default = 1'))?.id ?? null;
  const rows = await db.getAllAsync<{ id: string }>(
    `select e.id from exercises e where e.is_archived = 0 and not exists (
       select 1 from exercise_equipment g where g.exercise_id = e.id group by g.equipment_group
       having sum(case when g.equipment_id in (select equipment_id from location_equipment where location_id = ?) then 1 else 0 end) = 0)`,
    loc ?? '',
  );
  return new Set(rows.map((r) => r.id));
}

// Returns the doable set for a location and a resolver that maps any exercise to the nearest
// doable variation in the skill tree (easier first), so nothing asks for missing equipment.
export async function makeDoable(db: SQLiteDatabase, locationId: string | null) {
  const available = await availableAt(db, locationId);
  const neighbours = await db.getAllAsync<{ easier_id: string; harder_id: string }>('select easier_id, harder_id from exercise_progressions');
  const doable = (id: string): string | null => {
    if (available.has(id)) return id;
    const seen = new Set([id]);
    let frontier = [id];
    for (let depth = 0; depth < 3 && frontier.length; depth++) {
      const next: string[] = [];
      for (const f of frontier) {
        const easier = neighbours.filter((n) => n.harder_id === f).map((n) => n.easier_id);
        const harder = neighbours.filter((n) => n.easier_id === f).map((n) => n.harder_id);
        for (const n of [...easier, ...harder]) {
          if (seen.has(n)) continue;
          seen.add(n);
          next.push(n);
        }
      }
      const hit = next.find((n) => available.has(n));
      if (hit) return hit;
      frontier = next;
    }
    return null;
  };
  return { available, doable };
}

// Builds a program from the user's current coach tiers: key exercises of each tier,
// sets and rep targets taken from the tier's unlock criteria.
export async function generateProgram(db: SQLiteDatabase, p: GenerateParams): Promise<string> {
  const tracks = await db.getAllAsync<{ slug: string; tier_json: string }>(
    `select t.slug, json_object('key', ct.key_exercise_ids, 'crit', ct.criteria) as tier_json
     from user_tracks u join coach_tracks t on t.id = u.track_id
     join coach_tiers ct on ct.track_id = u.track_id and ct.tier = u.current_tier
     order by t.position`,
  );
  const byTrack = new Map(tracks.map((t) => [t.slug, JSON.parse(t.tier_json) as { key: string; crit: string }]));
  // criteria of the tiers below the current one, oldest first, per track
  const lower = await db.getAllAsync<{ slug: string; criteria: string }>(
    `select t.slug, ct.criteria from user_tracks u join coach_tracks t on t.id = u.track_id
     join coach_tiers ct on ct.track_id = u.track_id and ct.tier < u.current_tier order by t.slug, ct.tier`,
  );
  const passedCrits = new Map<string, Criterion[]>();
  for (const r of lower) passedCrits.set(r.slug, [...(passedCrits.get(r.slug) ?? []), ...(JSON.parse(r.criteria) as Criterion[])]);
  const exRows = await db.getAllAsync<Exercise>('select * from exercises');
  const ex = new Map(exRows.map((e) => [e.id, e]));
  const { available, doable } = await makeDoable(db, p.locationId ?? null);
  const loadGear = await db.getFirstAsync<{ n: number }>(
    `select count(*) as n from location_equipment le join locations l on l.id = le.location_id
     where (l.id = ? or (? is null and l.is_default = 1)) and le.equipment_id in ('eq.weight-belt', 'eq.dumbbells', 'eq.kettlebell')`,
    p.locationId ?? null, p.locationId ?? null,
  );
  const canLoad = (loadGear?.n ?? 0) > 0;

  const pick = (slug: string, variant: 0 | 1): ItemDraft | null => {
    const t = byTrack.get(slug);
    if (!t) return null;
    const keys: string[] = JSON.parse(t.key);
    const crits: Criterion[] = JSON.parse(t.crit);
    const wanted = keys[variant] ?? keys[0];
    const id = doable(wanted) ?? keys.map(doable).find(Boolean) ?? null;
    const e = id ? ex.get(id) : undefined;
    if (!e) return null;
    const own = id === wanted ? crits.find((c) => c.exercise_id === id) : undefined;
    if (own) return defaultItem(e, own, canLoad);
    // no criterion at this tier: reuse the one from the highest tier already passed, at the level reached
    const passed = (passedCrits.get(slug) ?? []).filter((c) => c.exercise_id === id).pop();
    if (passed) return defaultItem(e, { ...passed, load: passed.load ? passed.load + 10 : undefined }, canLoad);
    return defaultItem(e, undefined, canLoad);
  };
  const warmup = [ex.get('ex.cat-cow'), ex.get('ex.jumping-jack')].filter((e) => e && available.has(e.id)).map((e) => {
    const d = defaultItem(e!, undefined, true, 'warmup');
    return { ...d, sets_min: 1, sets_max: 1, rest_seconds: 15, target_min: e!.default_unit === 'seconds' ? 30 : 8, target_max: e!.default_unit === 'seconds' ? 45 : 10 };
  });

  const fullBody = p.weekdays.length <= 3;
  const plans: { name: string; tracks: string[]; variant: 0 | 1 }[] = fullBody
    ? [
        { name: tr('Corps complet A', 'Full body A'), tracks: ['pull', 'push', 'legs', 'core', 'balance'], variant: 0 },
        { name: tr('Corps complet B', 'Full body B'), tracks: ['dips', 'pull', 'legs', 'balance', 'core'], variant: 1 },
      ]
    : [
        { name: tr('Haut du corps', 'Upper body'), tracks: ['pull', 'push', 'dips', 'balance'], variant: 0 },
        { name: tr('Bas du corps et gainage', 'Lower body and core'), tracks: ['legs', 'core', 'balance'], variant: 1 },
      ];
  // skills the coach follows (front lever, planche…) go first, while fresh, shared between the two routines
  const skills = tracks.map((t) => t.slug).filter((s) => !BASE_TRACKS.includes(s));
  skills.forEach((s, i) => plans[i % 2].tracks.unshift(s));

  const routineIds: string[] = [];
  for (const plan of plans) {
    let items = plan.tracks
      .map((t) => {
        const it = pick(t, plan.variant);
        return it && skills.includes(t) ? { ...it, phase: 'skill' as const, rest_seconds: 150 } : it;
      })
      .filter((x): x is ItemDraft => !!x);
    // fit the chosen session length: drop the last tracks until it fits (keep at least 2 exercises)
    while (items.length > 2 && estimateMinutes([...warmup, ...items]) > p.minutes) items = items.slice(0, -1);
    routineIds.push(await createRoutine(db, plan.name, 'generated', [...warmup, ...items]));
  }

  const journeyId = uuid();
  const t = nowIso();
  const start = localDate();
  await db.runAsync(
    `insert into journeys (id, name, description, source, status, schedule_kind, weekdays, duration_weeks, session_minutes,
       deload_every_weeks, progression_mode, start_date, created_at, updated_at)
     values (?, ?, ?, 'generated', 'active', 'weekdays', ?, ?, ?, 4, 'auto', ?, ?, ?)`,
    journeyId, p.name ?? tr('Mon programme', 'My program'), tr('Créé à partir de tes paliers.', 'Built from your tiers.'), JSON.stringify([...p.weekdays].sort()), p.weeks ?? 8, p.minutes, start, t, t,
  );
  const days = [...p.weekdays].sort();
  for (const [i, d] of days.entries()) {
    await db.runAsync(
      'insert into journey_slots (id, journey_id, week_from, day_key, routine_id, position) values (?, ?, 1, ?, ?, 0)',
      uuid(), journeyId, d, routineIds[i % routineIds.length],
    );
  }
  await db.runAsync("update journeys set status = 'paused' where id != ? and status = 'active' and source = 'generated'", journeyId);
  await materialize(db, journeyId);
  return journeyId;
}

// (Re)builds future planned sessions from the journey's slots. Past and done sessions are kept.
export async function materialize(db: SQLiteDatabase, journeyId: string) {
  const j = await db.getFirstAsync<Journey>('select * from journeys where id = ?', journeyId);
  if (!j || !j.start_date) return;
  const slots = await db.getAllAsync<{ day_key: number; routine_id: string; week_from: number; week_to: number | null }>(
    'select day_key, routine_id, week_from, week_to from journey_slots where journey_id = ? order by day_key, position',
    journeyId,
  );
  const today = localDate();
  await db.runAsync("delete from planned_sessions where journey_id = ? and status = 'planned' and scheduled_on >= ?", journeyId, today);
  // a fixed-length program ends after its weeks; an open-ended one is planned 12 weeks ahead of today
  // and rolled forward at every app start (rollForward)
  const totalDays = j.duration_weeks ? j.duration_weeks * 7 : daysBetween(j.start_date, today) + 84;
  for (let i = 0; i < totalDays; i++) {
    const date = addDays(j.start_date, i);
    if (date < today) continue;
    const week = Math.floor(i / 7) + 1;
    let dayKey: number;
    if (j.schedule_kind === 'weekdays') dayKey = weekday(date);
    else if (j.schedule_kind === 'every_n_days') {
      if (i % (j.every_n_days ?? 2) !== 0) continue;
      dayKey = 1;
    } else dayKey = (i % (j.cycle_length_days ?? 7)) + 1;
    for (const s of slots) {
      if (s.day_key !== dayKey || week < s.week_from || (s.week_to != null && week > s.week_to)) continue;
      await db.runAsync(
        "insert or ignore into planned_sessions (id, journey_id, routine_id, scheduled_on, status) values (?, ?, ?, ?, 'planned')",
        uuid(), journeyId, s.routine_id, date,
      );
    }
  }
}

export async function getActiveJourney(db: SQLiteDatabase) {
  return db.getFirstAsync<Journey>("select * from journeys where status = 'active' order by updated_at desc limit 1");
}

export async function listJourneys(db: SQLiteDatabase) {
  return db.getAllAsync<Journey & { routines: number; done: number; planned: number }>(
    `select j.*, (select count(distinct routine_id) from journey_slots where journey_id = j.id) as routines,
       (select count(*) from planned_sessions where journey_id = j.id and status = 'done') as done,
       (select count(*) from planned_sessions where journey_id = j.id) as planned
     from journeys j where j.status != 'archived' order by j.status = 'active' desc, j.updated_at desc`,
  );
}

export async function upcomingSessions(db: SQLiteDatabase, days = 7) {
  const today = localDate();
  return db.getAllAsync<PlannedSession & { routine_name: string; est_minutes: number | null; journey_name: string; color: string | null }>(
    `select p.*, r.name as routine_name, r.est_minutes, j.name as journey_name, j.color from planned_sessions p
     join routines r on r.id = p.routine_id join journeys j on j.id = p.journey_id
     where j.status = 'active' and p.scheduled_on >= ? and p.scheduled_on < ? order by p.scheduled_on, j.name`,
    today, addDays(today, days),
  );
}

export async function getRoutineWithItems(db: SQLiteDatabase, routineId: string) {
  const routine = await db.getFirstAsync<Routine>('select * from routines where id = ?', routineId);
  const items = await db.getAllAsync<RoutineItem & { exercise_name: string; category: Exercise['category'] }>(
    `select i.*, e.name as exercise_name, e.category from routine_items i join exercises e on e.id = i.exercise_id
     where i.routine_id = ? order by ${PHASE_ORDER}, i.position`,
    routineId,
  );
  return { routine, items };
}

export type { TierRow };

// SQL sort key: warm-up, technique, strength, cool-down
export const PHASE_ORDER = "case i.phase when 'warmup' then 0 when 'skill' then 1 when 'strength' then 2 else 3 end";

// Keeps open-ended programs planned ahead: re-plans an active program when less than 8 weeks are left.
export async function rollForward(db: SQLiteDatabase) {
  const horizon = addDays(localDate(), 56);
  const rows = await db.getAllAsync<{ id: string; last: string | null }>(
    `select j.id, (select max(scheduled_on) from planned_sessions where journey_id = j.id) as last
     from journeys j where j.status = 'active' and j.duration_weeks is null`,
  );
  for (const r of rows) if (!r.last || r.last < horizon) await materialize(db, r.id);
}
