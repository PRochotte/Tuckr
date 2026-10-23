import type { SQLiteDatabase } from 'expo-sqlite';

import { createRoutine, defaultItem, estimateMinutes, makeDoable, type ItemDraft } from './programs';
import type { Exercise, Routine, RoutineItem } from './types';
import { nowIso, uuid } from './util';

// ---------- templates (generic splits, written for this app) ----------
type T = [slug: string, sets: number, min: number, max: number, rest?: number];
export type RoutineTemplate = { key: string; name: string; description: string; items: T[] };

export const ROUTINE_TEMPLATES: RoutineTemplate[] = [
  {
    key: 'push',
    name: 'Push',
    description: 'Pectoraux, épaules, triceps',
    items: [['push-up', 4, 8, 15], ['pike-push-up', 3, 6, 10], ['dip', 3, 6, 12], ['diamond-push-up', 3, 6, 12], ['plank', 3, 30, 60, 60]],
  },
  {
    key: 'pull',
    name: 'Pull',
    description: 'Dos, biceps, avant-bras',
    items: [['pull-up', 4, 4, 10], ['australian-row', 3, 8, 15], ['chin-up', 3, 4, 10], ['scapular-pull', 3, 8, 12, 60], ['dead-hang', 2, 20, 45, 60]],
  },
  {
    key: 'legs',
    name: 'Jambes',
    description: 'Quadriceps, fessiers, mollets',
    items: [['squat', 4, 15, 25], ['bulgarian-split-squat', 3, 8, 12], ['glute-bridge', 3, 12, 20], ['lunge', 3, 10, 15], ['calf-raise', 3, 15, 25, 45]],
  },
  {
    key: 'upper',
    name: 'Haut du corps',
    description: 'Poussée et tirage en alternance',
    items: [['push-up', 3, 8, 15], ['australian-row', 3, 8, 15], ['pike-push-up', 3, 6, 10], ['pull-up', 3, 4, 10], ['bench-dip', 3, 10, 15]],
  },
  {
    key: 'full',
    name: 'Corps complet',
    description: 'Un peu de tout en une séance',
    items: [['squat', 3, 12, 20], ['push-up', 3, 8, 15], ['australian-row', 3, 8, 15], ['lunge', 3, 10, 14], ['plank', 3, 30, 60, 60]],
  },
  {
    key: 'core',
    name: 'Gainage',
    description: 'Abdos et stabilité',
    items: [['dead-bug', 3, 10, 16, 45], ['plank', 3, 30, 60, 45], ['hollow-hold', 3, 15, 30, 45], ['knee-raise', 3, 8, 15, 60]],
  },
  {
    key: 'mobility',
    name: 'Mobilité',
    description: 'Séance douce, 15 minutes',
    items: [['cat-cow', 2, 8, 12, 15], ['deep-squat-hold', 3, 30, 60, 20], ['pike-stretch', 3, 30, 45, 20], ['shoulder-dislocate', 2, 10, 15, 20], ['bridge', 3, 10, 20, 30]],
  },
  {
    key: 'hiit',
    name: 'Cardio HIIT',
    description: 'Intervalles courts, gros effort',
    items: [['jumping-jack', 4, 30, 45, 15], ['mountain-climber', 4, 20, 40, 20], ['burpee', 4, 8, 12, 30], ['jump-squat', 4, 10, 15, 30]],
  },
];

// Program templates: routine templates on weekdays (1 = Monday).
export const PROGRAM_TEMPLATES: { key: string; name: string; description: string; days: [number, string][]; color: string }[] = [
  { key: 'ppl', name: 'Push / Pull / Jambes', description: '6 jours, chaque groupe deux fois par semaine', days: [[1, 'push'], [2, 'pull'], [3, 'legs'], [4, 'push'], [5, 'pull'], [6, 'legs']], color: 'blue' },
  { key: 'ppl3', name: 'Push / Pull / Jambes léger', description: '3 jours, chaque groupe une fois', days: [[1, 'push'], [3, 'pull'], [5, 'legs']], color: 'purple' },
  { key: 'upperlower', name: 'Haut / Bas', description: '4 jours en alternance', days: [[1, 'upper'], [2, 'legs'], [4, 'upper'], [5, 'legs']], color: 'green' },
  { key: 'full3', name: 'Corps complet', description: '3 jours, idéal pour débuter', days: [[1, 'full'], [3, 'full'], [5, 'full']], color: 'orange' },
];

export async function createRoutineFromTemplate(db: SQLiteDatabase, key: string, locationId: string | null = null): Promise<{ id: string; swapped: number }> {
  const tpl = ROUTINE_TEMPLATES.find((t) => t.key === key);
  if (!tpl) throw new Error('Modèle inconnu');
  const { doable } = await makeDoable(db, locationId);
  const exRows = await db.getAllAsync<Exercise>('select * from exercises');
  const ex = new Map(exRows.map((e) => [e.id, e]));
  let swapped = 0;
  const used = new Set<string>();
  const items: ItemDraft[] = [];
  for (const [slug, sets, min, max, rest] of tpl.items) {
    const wanted = `ex.${slug}`;
    const id = doable(wanted);
    if (!id || used.has(id)) continue; // no doable variation, or already in the routine
    if (id !== wanted) swapped++;
    used.add(id);
    const e = ex.get(id)!;
    // a swapped exercise may use another unit (reps vs seconds): keep the template numbers only when units match
    const sameUnit = ex.get(wanted)?.default_unit === e.default_unit;
    const base = defaultItem(e);
    items.push({
      ...base,
      sets_min: sets,
      sets_max: sets,
      target_min: sameUnit ? min : base.target_min,
      target_max: sameUnit ? max : base.target_max,
      rest_seconds: rest ?? base.rest_seconds,
    });
  }
  const id = await createRoutine(db, tpl.name, 'custom', items, tpl.description);
  return { id, swapped };
}

// ---------- routines ----------
export type RoutineRow = Routine & { items: number; programs: number };

export async function listRoutines(db: SQLiteDatabase) {
  return db.getAllAsync<RoutineRow>(
    `select r.*, (select count(*) from routine_items where routine_id = r.id) as items,
       (select count(distinct journey_id) from journey_slots where routine_id = r.id) as programs
     from routines r where r.is_archived = 0 order by r.updated_at desc`,
  );
}

export async function newRoutine(db: SQLiteDatabase, name = 'Nouvelle routine') {
  return createRoutine(db, name, 'custom', []);
}

export async function renameRoutine(db: SQLiteDatabase, id: string, name: string, description?: string | null) {
  const n = name.trim();
  if (!n) throw new Error('Le nom ne peut pas être vide');
  await db.runAsync('update routines set name = ?, description = ?, updated_at = ? where id = ?', n, description ?? null, nowIso(), id);
}

export async function duplicateRoutine(db: SQLiteDatabase, id: string) {
  const r = await db.getFirstAsync<Routine>('select * from routines where id = ?', id);
  if (!r) throw new Error('Routine introuvable');
  const items = await db.getAllAsync<RoutineItem>('select * from routine_items where routine_id = ? order by position', id);
  return createRoutine(db, `${r.name} (copie)`, 'custom', items.map(({ id: _i, routine_id: _r, position: _p, ...rest }) => rest), r.description ?? undefined);
}

// A routine used by a program (or by planned sessions) is archived instead of deleted, so history stays intact.
export async function deleteRoutine(db: SQLiteDatabase, id: string): Promise<'deleted' | 'archived'> {
  const used = await db.getAllAsync<{ name: string }>(
    'select distinct j.name from journey_slots s join journeys j on j.id = s.journey_id where s.routine_id = ?',
    id,
  );
  if (used.length) throw new Error(`Cette routine est utilisée par : ${used.map((u) => u.name).join(', ')}. Retire-la d’abord de ces programmes.`);
  const planned = await db.getFirstAsync<{ n: number }>('select count(*) as n from planned_sessions where routine_id = ?', id);
  if ((planned?.n ?? 0) > 0) {
    await db.runAsync('update routines set is_archived = 1, updated_at = ? where id = ?', nowIso(), id);
    return 'archived';
  }
  await db.runAsync('delete from routines where id = ?', id);
  return 'deleted';
}

async function refreshEstimate(db: SQLiteDatabase, routineId: string) {
  const items = await db.getAllAsync<RoutineItem>('select * from routine_items where routine_id = ?', routineId);
  await db.runAsync('update routines set est_minutes = ?, updated_at = ? where id = ?', items.length ? estimateMinutes(items) : null, nowIso(), routineId);
}

// ---------- items ----------
export async function addItem(db: SQLiteDatabase, routineId: string, exerciseId: string) {
  const e = await db.getFirstAsync<Exercise>('select * from exercises where id = ?', exerciseId);
  if (!e) throw new Error('Exercice introuvable');
  // one exercise once per routine: sets are logged per exercise, a duplicate would overwrite them
  const dup = await db.getFirstAsync<{ id: string }>('select id from routine_items where routine_id = ? and exercise_id = ?', routineId, exerciseId);
  if (dup) throw new Error(`${e.name} est déjà dans cette routine : augmente plutôt ses séries.`);
  const pos = (await db.getFirstAsync<{ p: number | null }>('select max(position) as p from routine_items where routine_id = ?', routineId))?.p ?? -1;
  const it = defaultItem(e);
  const id = uuid();
  await db.runAsync(
    `insert into routine_items (id, routine_id, position, exercise_id, superset_group, unit, sets_min, sets_max, target_min, target_max,
       rest_seconds, inner_rest_seconds, eccentric, resistance, load_kg, rpe_target, notes, style)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'normal')`,
    id, routineId, pos + 1, it.exercise_id, null, it.unit, it.sets_min, it.sets_max, it.target_min, it.target_max,
    it.rest_seconds, null, 0, 'none', null, null, null,
  );
  await refreshEstimate(db, routineId);
  return id;
}

export type ItemFields = Pick<
  RoutineItem,
  'unit' | 'sets_min' | 'sets_max' | 'target_min' | 'target_max' | 'rest_seconds' | 'superset_group' | 'inner_rest_seconds' | 'eccentric' | 'resistance' | 'load_kg' | 'rpe_target' | 'notes' | 'style'
>;

export function validateItem(f: ItemFields): string | null {
  if (f.sets_min < 1 || f.sets_max < f.sets_min) return 'Séries : le maximum doit être au moins égal au minimum.';
  if (f.target_min < 1 || f.target_max < f.target_min) return 'Objectif : le maximum doit être au moins égal au minimum.';
  if (f.sets_max > 20 || f.target_max > 999) return 'Valeur trop grande.';
  if (f.rest_seconds < 0 || f.rest_seconds > 900) return 'Repos entre 0 et 900 secondes.';
  if (f.resistance !== 'none' && f.resistance !== 'band' && (f.load_kg == null || f.load_kg <= 0)) return 'Indique la charge en kg.';
  return null;
}

export async function updateItem(db: SQLiteDatabase, itemId: string, f: ItemFields) {
  const err = validateItem(f);
  if (err) throw new Error(err);
  const before = await db.getFirstAsync<{ exercise_id: string; resistance: string; load_kg: number | null }>('select exercise_id, resistance, load_kg from routine_items where id = ?', itemId);
  const load = f.resistance === 'none' || f.resistance === 'band' ? null : f.load_kg;
  await db.runAsync(
    `update routine_items set unit = ?, sets_min = ?, sets_max = ?, target_min = ?, target_max = ?, rest_seconds = ?, superset_group = ?,
       inner_rest_seconds = ?, eccentric = ?, resistance = ?, load_kg = ?, rpe_target = ?, notes = ?, style = ? where id = ?`,
    f.unit, f.sets_min, f.sets_max, f.target_min, f.target_max, f.rest_seconds, f.superset_group,
    f.inner_rest_seconds, f.eccentric, f.resistance, load, f.rpe_target, f.notes?.trim() || null, f.style ?? 'normal', itemId,
  );
  // a load set by hand wins over the load the progression had reached
  if (before && (before.load_kg !== load || before.resistance !== f.resistance)) {
    await db.runAsync('update exercise_progress set next_load = null where exercise_id = ?', before.exercise_id);
  }
  // a changed range resets the remembered next target into the new range on the next session (getWorkout clamps it)
  const r = await db.getFirstAsync<{ routine_id: string }>('select routine_id from routine_items where id = ?', itemId);
  if (r) await refreshEstimate(db, r.routine_id);
}

export async function deleteItem(db: SQLiteDatabase, itemId: string) {
  const r = await db.getFirstAsync<{ routine_id: string; position: number }>('select routine_id, position from routine_items where id = ?', itemId);
  if (!r) return;
  await db.withTransactionAsync(async () => {
    await db.runAsync('delete from routine_items where id = ?', itemId);
    await db.runAsync('update routine_items set position = position - 1 where routine_id = ? and position > ?', r.routine_id, r.position);
  });
  await refreshEstimate(db, r.routine_id);
}

// Swap with the neighbour above (-1) or below (+1). Uses a temporary slot because (routine_id, position) is unique.
export async function moveItem(db: SQLiteDatabase, itemId: string, dir: -1 | 1) {
  const r = await db.getFirstAsync<{ routine_id: string; position: number }>('select routine_id, position from routine_items where id = ?', itemId);
  if (!r) return;
  const other = await db.getFirstAsync<{ id: string }>('select id from routine_items where routine_id = ? and position = ?', r.routine_id, r.position + dir);
  if (!other) return;
  await db.withTransactionAsync(async () => {
    await db.runAsync('update routine_items set position = -1 where id = ?', itemId);
    await db.runAsync('update routine_items set position = ? where id = ?', r.position, other.id);
    await db.runAsync('update routine_items set position = ? where id = ?', r.position + dir, itemId);
  });
}

export async function getItem(db: SQLiteDatabase, itemId: string) {
  return db.getFirstAsync<RoutineItem & { exercise_name: string; default_unit: string; routine_name: string }>(
    `select i.*, e.name as exercise_name, e.default_unit, r.name as routine_name from routine_items i
     join exercises e on e.id = i.exercise_id join routines r on r.id = i.routine_id where i.id = ?`,
    itemId,
  );
}

export const SUPERSET_LABELS = ['A', 'B', 'C', 'D'];

export const STYLE_LABEL: Record<RoutineItem['style'], string> = { normal: 'Normal', explosive: 'Explosif', pause: 'Pause en bas' };

export function itemSummary(it: Pick<RoutineItem, 'sets_min' | 'sets_max' | 'target_min' | 'target_max' | 'unit' | 'rest_seconds' | 'resistance' | 'load_kg' | 'eccentric' | 'superset_group' | 'rpe_target'> & { style?: RoutineItem['style'] }) {
  const u = it.unit === 'seconds' ? 's' : 'rép.';
  const sets = it.sets_min === it.sets_max ? `${it.sets_max}` : `${it.sets_min}–${it.sets_max}`;
  const target = it.target_min === it.target_max ? `${it.target_max}` : `${it.target_min}–${it.target_max}`;
  const parts = [`${sets} × ${target} ${u}`, `repos ${it.rest_seconds} s`];
  if (it.resistance === 'weight' && it.load_kg) parts.push(`+${it.load_kg} kg`);
  if (it.resistance === 'counterweight' && it.load_kg) parts.push(`aide ${it.load_kg} kg`);
  if (it.resistance === 'band') parts.push('élastique');
  if (it.style && it.style !== 'normal') parts.push(STYLE_LABEL[it.style].toLowerCase());
  if (it.eccentric) parts.push('excentrique');
  if (it.rpe_target) parts.push(`RPE ${it.rpe_target}`);
  if (it.superset_group != null) parts.push(`superset ${SUPERSET_LABELS[it.superset_group] ?? it.superset_group}`);
  return parts.join(' · ');
}
