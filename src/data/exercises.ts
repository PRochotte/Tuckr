import type { SQLiteDatabase } from 'expo-sqlite';

import type { Exercise } from './types';

export type ExerciseFilter = {
  text?: string;
  category?: Exercise['category'] | null;
  objective?: string | null; // objective id
  atLocation?: string | null; // only exercises doable with this location's equipment
};

export async function searchExercises(db: SQLiteDatabase, f: ExerciseFilter) {
  const where: string[] = ['e.is_archived = 0'];
  const args: (string | number)[] = [];
  if (f.text?.trim()) {
    where.push('(e.name like ? or e.description like ?)');
    const q = `%${f.text.trim()}%`;
    args.push(q, q);
  }
  if (f.category) {
    where.push('e.category = ?');
    args.push(f.category);
  }
  if (f.objective) {
    where.push('e.id in (select exercise_id from objective_exercises where objective_id = ?)');
    args.push(f.objective);
  }
  if (f.atLocation) {
    // every equipment group of the exercise must have at least one alternative available at the location
    where.push(`not exists (
      select 1 from exercise_equipment g where g.exercise_id = e.id
      group by g.equipment_group
      having sum(case when g.equipment_id in (select equipment_id from location_equipment where location_id = ?) then 1 else 0 end) = 0)`);
    args.push(f.atLocation);
  }
  return db.getAllAsync<Exercise & { mastery: number | null }>(
    `select e.*, p.mastery from exercises e left join exercise_progress p on p.exercise_id = e.id
     where ${where.join(' and ')} order by e.difficulty, e.name`,
    ...args,
  );
}

export async function getExercise(db: SQLiteDatabase, id: string) {
  const exercise = await db.getFirstAsync<Exercise>('select * from exercises where id = ?', id);
  if (!exercise) return null;
  const muscles = await db.getAllAsync<{ name: string; is_primary: number }>(
    'select m.name, em.is_primary from exercise_muscles em join muscles m on m.id = em.muscle_id where em.exercise_id = ? order by em.is_primary desc',
    id,
  );
  const equipment = await db.getAllAsync<{ name: string; equipment_group: number }>(
    'select q.name, ee.equipment_group from exercise_equipment ee join equipment q on q.id = ee.equipment_id where ee.exercise_id = ? order by ee.equipment_group',
    id,
  );
  const easier = await db.getAllAsync<Exercise>(
    'select e.* from exercise_progressions p join exercises e on e.id = p.easier_id where p.harder_id = ? order by e.difficulty',
    id,
  );
  const harder = await db.getAllAsync<Exercise>(
    'select e.* from exercise_progressions p join exercises e on e.id = p.harder_id where p.easier_id = ? order by e.difficulty',
    id,
  );
  const progress = await db.getFirstAsync<{ mastery: number; next_target: number | null; next_bumped: number; is_mastered: number }>(
    'select mastery, next_target, next_bumped, is_mastered from exercise_progress where exercise_id = ?',
    id,
  );
  const record = await db.getFirstAsync<{ value: number | null }>('select max(value) as value from personal_records where exercise_id = ?', id);
  return { exercise, muscles, equipment, easier, harder, progress, record: record?.value ?? null };
}

export async function listObjectives(db: SQLiteDatabase) {
  return db.getAllAsync<{ id: string; slug: string; name: string; kind: string; steps: number; active: number | null; mastered: number }>(
    `select o.id, o.slug, o.name, o.kind, (select count(*) from objective_exercises where objective_id = o.id) as steps,
       u.is_active as active,
       (select count(*) from objective_exercises oe join exercise_progress p on p.exercise_id = oe.exercise_id
          where oe.objective_id = o.id and p.is_mastered = 1) as mastered
     from objectives o left join user_objectives u on u.objective_id = o.id order by o.kind, o.name`,
  );
}

export async function listEquipment(db: SQLiteDatabase) {
  return db.getAllAsync<{ id: string; name: string }>('select id, name from equipment order by name');
}
