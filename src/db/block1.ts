// Bloc 1 (23/11/2026 -> 03/01/2027): the four routines of the plan, added once by migration v9.
// Fixed ids, so running it again (or importing a backup that already has them) adds nothing twice.
// Only inserts: no session, set or record is touched.
import type { SQLiteDatabase } from 'expo-sqlite';

type Opt = {
  group?: number; // superset / circuit group (0 = A, 1 = B): the exercises of a group are done in turn, round after round
  inner?: number; // rest between two exercises of a circuit
  style?: 'normal' | 'explosive' | 'pause';
  load?: number; // added weight in kg (weighted item)
  rpe?: number;
  notes?: string;
};
// [exercise slug, phase, sets, target min, target max, rest after (s), options]
type Item = [slug: string, phase: 'skill' | 'strength', sets: number, min: number, max: number, rest: number, opt?: Opt];
type Block1Routine = { id: string; name: string; description: string; minutes: number; practice?: boolean; items: Item[] };

const CIRCUIT_A = { group: 0, inner: 60, rpe: 8 };
const CORE_B = { group: 1, inner: 30 };

export const BLOCK1: Block1Routine[] = [
  {
    id: 'bloc1-pull',
    name: 'Bloc 1 · Pull',
    description: 'Technique muscle-up et front lever à frais, puis force en circuit (3 tours) et bas du dos.',
    minutes: 60,
    items: [
      ['high-pull-up', 'skill', 4, 3, 5, 150, { style: 'explosive', notes: 'Barre au sternum puis vers le nombril. Arrêt dès que la hauteur baisse.' }],
      ['ring-transition-assisted', 'skill', 3, 5, 8, 150, { notes: 'Anneaux bas, pieds au sol, faux grip. Pas de négative de transition au poids du corps.' }],
      ['tuck-front-lever', 'skill', 4, 8, 10, 150, { notes: 'Dos plat, bassin à hauteur des épaules. Arrêt dès que le dos s’arrondit.' }],
      ['pull-up', 'strength', 3, 6, 12, 150, { ...CIRCUIT_A }],
      ['chin-up', 'strength', 3, 5, 10, 150, { ...CIRCUIT_A }],
      ['ring-row', 'strength', 3, 10, 15, 150, { ...CIRCUIT_A, notes: 'En faux grip.' }],
      ['arch-hold', 'strength', 3, 20, 40, 60, { ...CORE_B, notes: 'Arch body.' }],
      ['good-morning', 'strength', 3, 12, 20, 60, { ...CORE_B }],
    ],
  },
  {
    id: 'bloc1-push',
    name: 'Bloc 1 · Push',
    description: 'Planche leans et support aux anneaux à frais, puis force en circuit (3 tours) et abdos.',
    minutes: 65,
    items: [
      ['planche-lean', 'skill', 4, 15, 20, 150, { notes: 'Aux parallettes. Bras verrouillés, omoplates écartées.' }],
      ['ring-support-hold', 'skill', 3, 20, 30, 120, { notes: 'Anneaux collés au corps, paumes vers l’avant.' }],
      ['dip', 'strength', 3, 8, 12, 150, { ...CIRCUIT_A, load: 5, notes: 'Lestés à la barre, sac à dos. 15 kg max.' }],
      ['ring-dip', 'strength', 3, 6, 10, 150, { ...CIRCUIT_A, notes: 'Jambes pliées.' }],
      ['pseudo-planche-push-up', 'strength', 3, 6, 12, 150, { ...CIRCUIT_A }],
      ['ring-push-up', 'strength', 3, 10, 15, 150, { ...CIRCUIT_A }],
      ['l-sit', 'strength', 3, 10, 20, 60, { ...CORE_B }],
      ['hollow-hold', 'strength', 3, 20, 40, 60, { ...CORE_B }],
      ['pike-compression', 'strength', 3, 10, 15, 60, { ...CORE_B }],
    ],
  },
  {
    id: 'bloc1-mobility',
    name: 'Bloc 1 · Mobilité',
    description: 'Mercredi, 20 à 30 min : épaules, poignets, hanches et ischios. Ne fait pas bouger les objectifs.',
    minutes: 25,
    practice: true,
    items: [
      ['shoulder-dislocate', 'strength', 2, 10, 10, 20, { notes: 'Avec un élastique, un bâton ou une serviette.' }],
      ['chest-stretch', 'strength', 2, 30, 30, 20, { notes: 'Chaque côté.' }],
      ['wrist-warmup', 'strength', 2, 10, 10, 20, { notes: 'Rotations puis appuis sur les doigts.' }],
      ['pike-stretch', 'strength', 3, 30, 30, 20],
      ['pancake-stretch', 'strength', 3, 30, 30, 20],
    ],
  },
  {
    id: 'bloc1-technique',
    name: 'Bloc 1 · Technique samedi',
    description: '30 min de figures, sans force et sans échec. Ne fait pas bouger les objectifs de la semaine.',
    minutes: 30,
    practice: true,
    items: [
      ['planche-lean', 'skill', 2, 15, 15, 120, { notes: 'Aux parallettes.' }],
      ['tuck-front-lever', 'skill', 2, 8, 8, 120],
      ['ring-transition-assisted', 'skill', 2, 3, 3, 120, { notes: 'Anneaux bas, pieds au sol.' }],
    ],
  },
];

export async function seedBlock1(db: SQLiteDatabase) {
  const t = new Date().toISOString();
  for (const r of BLOCK1) {
    const res = await db.runAsync(
      `insert or ignore into routines (id, name, description, source, est_minutes, format, practice, created_at, updated_at)
       values (?, ?, ?, 'custom', ?, 'sets', ?, ?, ?)`,
      r.id, r.name, r.description, r.minutes, r.practice ? 1 : 0, t, t,
    );
    if (res.changes === 0) continue; // already there: leave it as the user edited it
    for (const [pos, [slug, phase, sets, min, max, rest, o = {}]] of r.items.entries()) {
      const ex = await db.getFirstAsync<{ id: string; default_unit: 'reps' | 'seconds' }>('select id, default_unit from exercises where id = ?', `ex.${slug}`);
      if (!ex) continue;
      await db.runAsync(
        `insert or ignore into routine_items (id, routine_id, position, exercise_id, superset_group, unit, sets_min, sets_max, target_min, target_max,
           rest_seconds, inner_rest_seconds, eccentric, resistance, load_kg, rpe_target, notes, style, phase)
         values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?)`,
        `${r.id}-${String(pos + 1).padStart(2, '0')}`, r.id, pos, ex.id, o.group ?? null, ex.default_unit, sets, sets, min, max,
        rest, o.group != null ? (o.inner ?? 0) : null, o.load ? 'weight' : 'none', o.load ?? null, o.rpe ?? null, o.notes ?? null,
        o.style ?? 'normal', phase,
      );
    }
  }
}
