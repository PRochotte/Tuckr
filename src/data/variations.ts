// Harder-variation offer: when an exercise is mastered (top of its range twice in a row), the user either
// switches to a harder variation in every routine that uses it, or keeps it and the range goes up a step.
// Declining resets the mastery, so the offer comes back once the new top is reached twice.
import type { SQLiteDatabase } from 'expo-sqlite';

import { availableAt } from './programs';
import type { Unit } from './types';
import { nowIso } from './util';

export type HarderOption = { id: string; name: string; difficulty: number; default_unit: Unit; doable: boolean };

export async function harderOptions(db: SQLiteDatabase, exerciseId: string): Promise<HarderOption[]> {
  const rows = await db.getAllAsync<Omit<HarderOption, 'doable'>>(
    `select e.id, e.name, e.difficulty, e.default_unit from exercise_progressions p join exercises e on e.id = p.harder_id
     where p.easier_id = ? and e.is_archived = 0 order by e.difficulty, e.name`,
    exerciseId,
  );
  const available = await availableAt(db, null);
  return rows.map((r) => ({ ...r, doable: available.has(r.id) }));
}

// routine items still in use (archived routines keep their history untouched)
const liveItems = (db: SQLiteDatabase, exerciseId: string) =>
  db.getAllAsync<{ id: string; routine_id: string; unit: Unit; target_min: number; target_max: number }>(
    `select i.id, i.routine_id, i.unit, i.target_min, i.target_max from routine_items i join routines r on r.id = i.routine_id
     where i.exercise_id = ? and r.is_archived = 0`,
    exerciseId,
  );

const round5 = (v: number) => Math.round(v / 5) * 5;

// A harder variation starts lower in the range: about 60 % of the reps, half the hold time.
function startRange(unit: Unit, min: number, max: number, toUnit: Unit): [number, number] {
  if (unit !== toUnit) return toUnit === 'seconds' ? [10, 20] : [5, 8];
  if (unit === 'seconds') {
    const lo = Math.max(5, round5(min * 0.5));
    return [lo, Math.max(lo + 5, round5(max * 0.5))];
  }
  const lo = Math.max(3, Math.round(min * 0.6));
  return [lo, Math.max(lo + 2, Math.round(max * 0.6))];
}

const closeOffer = (db: SQLiteDatabase, exerciseId: string, status: 'read' | 'dismissed') =>
  db.runAsync("update coach_messages set status = ? where rule like ? and status in ('new','read')", status, `mastered:${exerciseId}:%`);

// Returns how many routines were changed.
export async function acceptHarder(db: SQLiteDatabase, fromId: string, toId: string): Promise<number> {
  const to = await db.getFirstAsync<{ default_unit: Unit }>('select default_unit from exercises where id = ?', toId);
  if (!to) throw new Error('Exercice introuvable');
  let changed = 0;
  await db.withTransactionAsync(async () => {
    for (const i of await liveItems(db, fromId)) {
      // a routine that already has the harder variation keeps both rather than getting a duplicate
      const dup = await db.getFirstAsync('select 1 from routine_items where routine_id = ? and exercise_id = ?', i.routine_id, toId);
      if (dup) continue;
      const [lo, hi] = startRange(i.unit, i.target_min, i.target_max, to.default_unit);
      await db.runAsync(
        'update routine_items set exercise_id = ?, unit = ?, target_min = ?, target_max = ? where id = ?',
        toId, to.default_unit, lo, hi, i.id,
      );
      changed += 1;
    }
    await closeOffer(db, fromId, 'read');
  });
  return changed;
}

// Keeps the exercise: the top of every range goes up two steps, and the first set asks one step more
// (12/12/12 -> 13/12/12), the rest following one set per session.
export async function declineHarder(db: SQLiteDatabase, exerciseId: string): Promise<{ target: number; unit: Unit } | null> {
  const items = await liveItems(db, exerciseId);
  if (!items.length) return null;
  const unit = items[0].unit;
  const step = unit === 'seconds' ? 5 : 1;
  const p = await db.getFirstAsync<{ next_target: number | null }>('select next_target from exercise_progress where exercise_id = ?', exerciseId);
  const base = Math.max(p?.next_target ?? 0, ...items.map((i) => i.target_max));
  const target = base + step;
  await db.withTransactionAsync(async () => {
    for (const i of items) {
      await db.runAsync('update routine_items set target_max = max(target_max + ?, ?) where id = ?', 2 * step, target, i.id);
    }
    await db.runAsync(
      'update exercise_progress set next_target = ?, next_bumped = 1, mastery = 4, streak_success = 0, updated_at = ? where exercise_id = ?',
      base, nowIso(), exerciseId,
    );
    await closeOffer(db, exerciseId, 'dismissed');
  });
  return { target, unit };
}
