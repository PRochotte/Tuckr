// Hand-built programs: a name, a colour, and routines placed on weekdays. Several programs
// can be active at once (e.g. a Push program on Monday/Thursday and a Pull program on Tuesday/Friday).
import type { SQLiteDatabase } from 'expo-sqlite';

import { materialize } from './programs';
import { createRoutineFromTemplate, programTemplates } from './routines';
import { getRunSettings, saveRunSettings } from './runs';
import type { Journey } from './types';
import { localDate, nowIso, uuid } from './util';
import { t as tr } from '@/i18n';

export async function createCustomProgram(db: SQLiteDatabase, name: string, color = 'blue') {
  const id = uuid();
  const t = nowIso();
  await db.runAsync(
    `insert into journeys (id, name, source, status, schedule_kind, weekdays, duration_weeks, progression_mode, color, created_at, updated_at)
     values (?, ?, 'custom', 'draft', 'weekdays', '[]', null, 'auto', ?, ?, ?)`,
    id, name.trim() || 'Mon programme', color, t, t,
  );
  return id;
}

export type ProgramSlot = { id: string; day_key: number; routine_id: string; routine_name: string; est_minutes: number | null; position: number };

export async function getProgram(db: SQLiteDatabase, id: string) {
  const journey = await db.getFirstAsync<Journey>('select * from journeys where id = ?', id);
  const slots = await db.getAllAsync<ProgramSlot>(
    `select s.id, s.day_key, s.routine_id, r.name as routine_name, r.est_minutes, s.position
     from journey_slots s join routines r on r.id = s.routine_id where s.journey_id = ? order by s.day_key, s.position`,
    id,
  );
  return { journey, slots };
}

export type ProgramSettings = {
  name: string;
  color: string;
  duration_weeks: number | null;
  deload_every_weeks: number | null;
  description?: string | null;
};

export async function saveProgramSettings(db: SQLiteDatabase, id: string, s: ProgramSettings) {
  const name = s.name.trim();
  if (!name) throw new Error(tr('Donne un nom au programme.', 'Give the program a name.'));
  await db.runAsync(
    'update journeys set name = ?, color = ?, duration_weeks = ?, deload_every_weeks = ?, description = ?, updated_at = ? where id = ?',
    name, s.color, s.duration_weeks, s.deload_every_weeks, s.description ?? null, nowIso(), id,
  );
  await syncWeekdays(db, id);
}

async function syncWeekdays(db: SQLiteDatabase, id: string) {
  const days = await db.getAllAsync<{ day_key: number }>('select distinct day_key from journey_slots where journey_id = ? order by day_key', id);
  await db.runAsync('update journeys set weekdays = ?, updated_at = ? where id = ?', JSON.stringify(days.map((d) => d.day_key)), nowIso(), id);
  const j = await db.getFirstAsync<{ status: string }>('select status from journeys where id = ?', id);
  if (j?.status === 'active') await materialize(db, id);
}

export async function addSlot(db: SQLiteDatabase, programId: string, dayKey: number, routineId: string) {
  const pos = (await db.getFirstAsync<{ p: number | null }>('select max(position) as p from journey_slots where journey_id = ? and day_key = ?', programId, dayKey))?.p ?? -1;
  await db.runAsync(
    'insert into journey_slots (id, journey_id, week_from, day_key, routine_id, position) values (?, ?, 1, ?, ?, ?)',
    uuid(), programId, dayKey, routineId, pos + 1,
  );
  await syncWeekdays(db, programId);
}

export async function removeSlot(db: SQLiteDatabase, slotId: string) {
  const s = await db.getFirstAsync<{ journey_id: string; routine_id: string }>('select journey_id, routine_id from journey_slots where id = ?', slotId);
  if (!s) return;
  await db.runAsync('delete from journey_slots where id = ?', slotId);
  await syncWeekdays(db, s.journey_id);
}

// Copies every routine of one day onto other days (e.g. Monday's Push also on Thursday).
export async function copyDay(db: SQLiteDatabase, programId: string, from: number, to: number[]) {
  const src = await db.getAllAsync<{ routine_id: string }>('select routine_id from journey_slots where journey_id = ? and day_key = ? order by position', programId, from);
  for (const d of to) {
    for (const s of src) {
      const exists = await db.getFirstAsync<{ id: string }>('select id from journey_slots where journey_id = ? and day_key = ? and routine_id = ?', programId, d, s.routine_id);
      if (!exists) await addSlot(db, programId, d, s.routine_id);
    }
  }
}

export async function setProgramStatus(db: SQLiteDatabase, id: string, status: 'active' | 'paused') {
  const slots = await db.getFirstAsync<{ n: number }>('select count(*) as n from journey_slots where journey_id = ?', id);
  if (status === 'active' && !(slots?.n ?? 0)) throw new Error(tr('Ajoute au moins une routine sur un jour avant d’activer le programme.', 'Add at least one routine on a day before activating the program.'));
  const j = await db.getFirstAsync<{ start_date: string | null; status: string }>('select start_date, status from journeys where id = ?', id);
  // a program started fresh begins today; a paused one keeps its start so week numbers (and deloads) stay right
  const start = status === 'active' && (!j?.start_date || j.status === 'draft') ? localDate() : j?.start_date ?? null;
  await db.runAsync('update journeys set status = ?, start_date = ?, updated_at = ? where id = ?', status, start, nowIso(), id);
  if (status === 'active') await materialize(db, id);
  else await db.runAsync("delete from planned_sessions where journey_id = ? and status = 'planned' and scheduled_on >= ?", id, localDate());
}

export async function deleteProgram(db: SQLiteDatabase, id: string) {
  // planned sessions and slots cascade; finished workouts keep their history (planned_session_id becomes null)
  await db.runAsync('delete from journeys where id = ?', id);
}

export async function createProgramFromTemplate(db: SQLiteDatabase, key: string) {
  const tpl = programTemplates().find((t) => t.key === key);
  if (!tpl) throw new Error(tr('Modèle inconnu', 'Unknown template'));
  let programId = '';
  let swapped = 0;
  await db.withTransactionAsync(async () => {
    programId = await createCustomProgram(db, tpl.name, tpl.color);
    await db.runAsync('update journeys set description = ?, duration_weeks = ? where id = ?', tpl.description, tpl.weeks ?? null, programId);
    if (tpl.runDays) await saveRunSettings(db, { ...(await getRunSettings(db)), days: tpl.runDays });
    const made = new Map<string, string>();
    for (const [day, routineKey] of tpl.days) {
      if (!made.has(routineKey)) {
        const r = await createRoutineFromTemplate(db, routineKey);
        swapped += r.swapped;
        made.set(routineKey, r.id);
      }
      await addSlot(db, programId, day, made.get(routineKey)!);
    }
  });
  return { programId, swapped };
}

// Which programs train on which day of the coming week: feeds the conflict hint in the builder.
export async function weekLoad(db: SQLiteDatabase, exceptProgram?: string) {
  const rows = await db.getAllAsync<{ day_key: number; name: string; color: string | null }>(
    `select distinct s.day_key, j.name, j.color from journey_slots s join journeys j on j.id = s.journey_id
     where j.status = 'active' and j.id != ?`,
    exceptProgram ?? '',
  );
  return rows;
}
