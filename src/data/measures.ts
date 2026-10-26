// Monthly test (max reps and holds on the base movements) and body measurements, one row per value.
import type { SQLiteDatabase } from 'expo-sqlite';

import { daysBetween, localDate, nowIso, uuid } from './util';
import { t as tr } from '@/i18n';

export type MeasureKind = 'max_pullups' | 'max_dips' | 'max_pushups' | 'max_squats' | 'lsit_hold' | 'bodyweight' | 'waist';

export const TEST_KINDS: MeasureKind[] = ['max_pullups', 'max_dips', 'max_pushups', 'max_squats', 'lsit_hold'];
export const BODY_KINDS: MeasureKind[] = ['bodyweight', 'waist'];
export const TEST_EVERY_DAYS = 28;

export const measureInfo = (k: MeasureKind): { label: string; unit: string; how: string; step: number; max: number } =>
  ({
    max_pullups: { label: tr('Tractions max', 'Max pull-ups'), unit: tr('rép.', 'reps'), how: tr('Bras tendus en bas, menton au-dessus de la barre en haut, sans élan.', 'Straight arms at the bottom, chin over the bar at the top, no swing.'), step: 1, max: 100 },
    max_dips: { label: tr('Dips max', 'Max dips'), unit: tr('rép.', 'reps'), how: tr('Épaules sous les coudes en bas, bras verrouillés en haut.', 'Shoulders below the elbows at the bottom, arms locked at the top.'), step: 1, max: 150 },
    max_pushups: { label: tr('Pompes max', 'Max push-ups'), unit: tr('rép.', 'reps'), how: tr('Poitrine à un poing du sol, corps gainé, sans pause au sol.', 'Chest a fist from the floor, tight body, no rest on the floor.'), step: 1, max: 200 },
    max_squats: { label: tr('Squats en 1 minute', 'Squats in 1 minute'), unit: tr('rép.', 'reps'), how: tr('Cuisses parallèles au sol, le plus possible en 60 secondes.', 'Thighs parallel to the floor, as many as possible in 60 seconds.'), step: 1, max: 150 },
    lsit_hold: { label: tr('L-sit ou tuck L-sit', 'L-sit or tuck L-sit'), unit: 's', how: tr('Le plus longtemps possible, sur des barres ou au sol. Note la version faite.', 'As long as possible, on bars or on the floor. Note which version.'), step: 1, max: 300 },
    bodyweight: { label: tr('Poids de corps', 'Body weight'), unit: 'kg', how: tr('Le matin, à jeun, même balance.', 'In the morning, before eating, same scale.'), step: 0.1, max: 300 },
    waist: { label: tr('Tour de taille', 'Waist'), unit: 'cm', how: tr('Au niveau du nombril, ventre relâché.', 'At the navel, belly relaxed.'), step: 0.5, max: 250 },
  })[k];

// Saves the values entered for one day; a value entered again the same day replaces the first.
export async function saveMeasures(db: SQLiteDatabase, date: string, values: Partial<Record<MeasureKind, number>>) {
  const entries = Object.entries(values).filter(([, v]) => v != null && Number.isFinite(v) && v > 0) as [MeasureKind, number][];
  if (!entries.length) throw new Error(tr('Entre au moins une valeur.', 'Enter at least one value.'));
  await db.withTransactionAsync(async () => {
    for (const [kind, value] of entries) {
      if (value > measureInfo(kind).max) throw new Error(tr(`${measureInfo(kind).label} : valeur trop grande.`, `${measureInfo(kind).label}: value too large.`));
      await db.runAsync('delete from measurements where kind = ? and measured_on = ?', kind, date);
      await db.runAsync('insert into measurements (id, measured_on, kind, value, created_at) values (?, ?, ?, ?, ?)', uuid(), date, kind, value, nowIso());
    }
  });
}

export const deleteMeasuresOn = (db: SQLiteDatabase, date: string) => db.runAsync('delete from measurements where measured_on = ?', date);

export type MeasureRow = { measured_on: string; kind: MeasureKind; value: number };

export function listMeasures(db: SQLiteDatabase, kinds: MeasureKind[]) {
  return db.getAllAsync<MeasureRow>(
    `select measured_on, kind, value from measurements where kind in (${kinds.map(() => '?').join(',')}) order by measured_on`,
    ...kinds,
  );
}

export async function lastValue(db: SQLiteDatabase, kind: MeasureKind) {
  return (await db.getFirstAsync<{ value: number }>('select value from measurements where kind = ? order by measured_on desc limit 1', kind))?.value ?? null;
}

// Days since the last monthly test, null when none was taken.
export async function daysSinceTest(db: SQLiteDatabase) {
  const r = await db.getFirstAsync<{ d: string | null }>(
    `select max(measured_on) as d from measurements where kind in (${TEST_KINDS.map(() => '?').join(',')})`,
    ...TEST_KINDS,
  );
  return r?.d ? daysBetween(r.d, localDate()) : null;
}
