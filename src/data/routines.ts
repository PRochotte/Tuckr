import type { SQLiteDatabase } from 'expo-sqlite';

import { createRoutine, defaultItem, estimateMinutes, makeDoable, type ItemDraft } from './programs';
import type { Exercise, Phase, Routine, RoutineFormat, RoutineItem } from './types';
import { nowIso, uuid } from './util';
import { t as tr } from '@/i18n';

// ---------- templates (written for this app, on the usual street workout formats) ----------
// [slug, sets, min, max, rest, phase]: phase 'skill' puts the item in the technique block, before the main work.
type T = [slug: string, sets: number, min: number, max: number, rest?: number, phase?: 'skill'];
export type TemplateGroup = 'fullbody' | 'push' | 'pull' | 'abs' | 'legs' | 'skill' | 'short' | 'timed' | 'other';
// gear: 'none' = floor only (a table, a door), 'bar' = a pull-up bar and parallel bars, as in a street workout park
export type RoutineTemplate = { key: string; name: string; description: string; group: TemplateGroup; gear: 'none' | 'bar'; format?: RoutineFormat; minutes?: number; items: T[] };

export const templateGroups = (): { value: TemplateGroup; label: string }[] => [
  { value: 'fullbody', label: 'Full body' },
  { value: 'push', label: 'Push' },
  { value: 'pull', label: 'Pull' },
  { value: 'abs', label: tr('Abdos', 'Abs') },
  { value: 'legs', label: tr('Jambes', 'Legs') },
  { value: 'skill', label: tr('Figures', 'Skills') },
  { value: 'short', label: tr('Express', 'Quick') },
  { value: 'timed', label: tr('EMOM, AMRAP, pyramide', 'EMOM, AMRAP, pyramid') },
  { value: 'other', label: tr('Mobilité et cardio', 'Mobility and cardio') },
];

export const routineTemplates = (): RoutineTemplate[] => [
  // ---- full body
  {
    key: 'full', group: 'fullbody', gear: 'bar',
    name: tr('Full body street', 'Street full body'),
    description: tr('Tractions, dips, rowing, pompes, squats et relevés de jambes', 'Pull-ups, dips, rows, push-ups, squats and leg raises'),
    items: [['pull-up', 4, 4, 10], ['dip', 4, 6, 12], ['australian-row', 3, 8, 15], ['push-up', 3, 10, 20], ['squat', 3, 15, 25, 60], ['hanging-leg-raise', 3, 6, 12, 60]],
  },
  {
    key: 'full-none', group: 'fullbody', gear: 'none',
    name: tr('Full body sans matériel', 'Full body, no equipment'),
    description: tr('Tout le corps au sol, chez soi ou en voyage', 'Whole body on the floor, at home or travelling'),
    items: [['push-up', 4, 8, 20], ['table-row', 4, 8, 15], ['squat', 4, 15, 30, 60], ['pike-push-up', 3, 6, 12], ['lunge', 3, 10, 16, 60], ['hollow-hold', 3, 20, 40, 45], ['arch-hold', 3, 20, 40, 45]],
  },
  {
    key: 'full-start', group: 'fullbody', gear: 'bar',
    name: tr('Full body débutant', 'Beginner full body'),
    description: tr('Les bases pour arriver aux premières tractions et aux premiers dips', 'The basics towards the first pull-ups and dips'),
    items: [['scapular-pull', 3, 6, 12, 60], ['negative-pull-up', 3, 3, 6], ['incline-push-up', 3, 8, 15], ['bench-dip', 3, 8, 15], ['squat', 3, 12, 20, 60], ['plank', 3, 20, 45, 45]],
  },
  {
    key: 'upper', group: 'fullbody', gear: 'bar',
    name: tr('Haut du corps', 'Upper body'),
    description: tr('Poussée et tirage en alternance', 'Push and pull in turn'),
    items: [['push-up', 3, 8, 15], ['australian-row', 3, 8, 15], ['pike-push-up', 3, 6, 10], ['pull-up', 3, 4, 10], ['bench-dip', 3, 10, 15]],
  },
  // ---- push
  {
    key: 'push', group: 'push', gear: 'bar',
    name: 'Push street',
    description: tr('Pectoraux, épaules, triceps aux barres', 'Chest, shoulders, triceps on the bars'),
    items: [['dip', 4, 6, 12], ['push-up', 4, 10, 20], ['straight-bar-dip', 3, 5, 10], ['pike-push-up', 3, 6, 12], ['diamond-push-up', 3, 8, 15, 60]],
  },
  {
    key: 'push-none', group: 'push', gear: 'none',
    name: tr('Push sans matériel', 'Push, no equipment'),
    description: tr('Toutes les pompes : classiques, déclinées, pike, archer, explosives', 'Every push-up: classic, decline, pike, archer, explosive'),
    items: [['explosive-push-up', 3, 5, 8], ['push-up', 4, 10, 20], ['decline-push-up', 3, 8, 15], ['pike-push-up', 3, 6, 12], ['archer-push-up', 3, 3, 6], ['diamond-push-up', 3, 8, 15, 60]],
  },
  // ---- pull
  {
    key: 'pull', group: 'pull', gear: 'bar',
    name: 'Pull street',
    description: tr('Dos, biceps, avant-bras à la barre', 'Back, biceps, forearms on the bar'),
    items: [['pull-up', 4, 4, 10], ['chin-up', 3, 4, 10], ['australian-row', 3, 8, 15], ['explosive-pull-up', 3, 3, 6], ['scapular-pull', 3, 8, 12, 60], ['dead-hang', 2, 20, 45, 60]],
  },
  {
    key: 'pull-none', group: 'pull', gear: 'none',
    name: tr('Pull sans barre', 'Pull, no bar'),
    description: tr('Tirage sous une table et à la porte, dos gainé', 'Table rows, door rows and back holds'),
    items: [['table-row', 4, 8, 15], ['door-row', 4, 10, 15], ['arch-hold', 3, 20, 40, 45], ['hollow-hold', 3, 20, 40, 45]],
  },
  // ---- abs
  {
    key: 'core', group: 'abs', gear: 'none',
    name: tr('Abdos au sol', 'Floor abs'),
    description: tr('Gainage, hollow et obliques', 'Planks, hollow work and obliques'),
    items: [['dead-bug', 3, 10, 16, 45], ['plank', 3, 30, 60, 45], ['hollow-hold', 3, 15, 30, 45], ['side-plank', 3, 20, 40, 45], ['hollow-rock', 3, 10, 20, 45]],
  },
  {
    key: 'abs-bar', group: 'abs', gear: 'bar',
    name: tr('Abdos à la barre', 'Abs on the bar'),
    description: tr('Relevés de jambes, toes to bar, L-sit, essuie-glaces', 'Leg raises, toes to bar, L-sit, windshield wipers'),
    items: [['hanging-leg-raise', 4, 6, 12, 60], ['toes-to-bar', 3, 4, 10, 60], ['l-sit', 3, 10, 20, 60], ['windshield-wiper', 3, 4, 8, 60], ['knee-raise', 2, 10, 15, 45]],
  },
  // ---- legs
  {
    key: 'legs', group: 'legs', gear: 'none',
    name: tr('Jambes', 'Legs'),
    description: tr('Quadriceps, fessiers, mollets', 'Quads, glutes, calves'),
    items: [['squat', 4, 15, 25], ['bulgarian-split-squat', 3, 8, 12], ['glute-bridge', 3, 12, 20], ['lunge', 3, 10, 15], ['calf-raise', 3, 15, 25, 45], ['wall-sit', 2, 30, 60, 60]],
  },
  {
    key: 'legs-power', group: 'legs', gear: 'none',
    name: tr('Jambes explosives', 'Explosive legs'),
    description: tr('Sauts, pistol assisté, cossack et nordic', 'Jumps, assisted pistols, cossacks and nordics'),
    items: [['jump-squat', 4, 6, 10], ['broad-jump', 3, 4, 6], ['assisted-pistol', 3, 4, 8], ['cossack-squat', 3, 6, 10], ['nordic-curl', 3, 3, 6], ['single-leg-calf-raise', 3, 10, 20, 45]],
  },
  // ---- skills: the technique block first, while fresh, then strength that carries over
  {
    key: 'skill-muscleup', group: 'skill', gear: 'bar',
    name: tr('Objectif muscle up', 'Muscle-up focus'),
    description: tr('Technique de transition puis tirage explosif et dips', 'Transition technique then explosive pulls and dips'),
    items: [['jumping-muscle-up', 4, 3, 5, 120, 'skill'], ['negative-muscle-up', 3, 2, 4, 150, 'skill'], ['explosive-pull-up', 4, 3, 6], ['chest-to-bar', 3, 3, 6], ['straight-bar-dip', 3, 5, 10]],
  },
  {
    key: 'skill-frontlever', group: 'skill', gear: 'bar',
    name: tr('Objectif front lever', 'Front lever focus'),
    description: tr('Maintiens et rowing en tuck, puis tractions et gainage', 'Tuck holds and rows, then pull-ups and core'),
    items: [['tuck-front-lever', 5, 8, 15, 120, 'skill'], ['tuck-front-lever-row', 3, 4, 8, 120, 'skill'], ['pull-up', 4, 5, 10], ['hanging-leg-raise', 3, 6, 12, 60], ['hollow-hold', 3, 20, 40, 45]],
  },
  {
    key: 'skill-backlever', group: 'skill', gear: 'bar',
    name: tr('Objectif back lever', 'Back lever focus'),
    description: tr('Skin the cat, german hang et tuck back lever', 'Skin the cat, German hang and tuck back lever'),
    items: [['skin-the-cat', 3, 3, 5, 120, 'skill'], ['german-hang', 3, 15, 30, 90, 'skill'], ['tuck-back-lever', 5, 8, 15, 120, 'skill'], ['chin-up', 3, 5, 10], ['arch-hold', 3, 20, 40, 45]],
  },
  {
    key: 'skill-planche', group: 'skill', gear: 'none',
    name: tr('Objectif planche', 'Planche focus'),
    description: tr('Planche lean et tuck planche, puis pompes pseudo-planche', 'Planche leans and tuck planche, then pseudo planche push-ups'),
    items: [['planche-lean', 5, 15, 30, 90, 'skill'], ['tuck-planche', 5, 5, 12, 120, 'skill'], ['pseudo-planche-push-up', 3, 5, 10], ['pike-push-up', 3, 6, 12], ['hollow-hold', 3, 20, 40, 45]],
  },
  {
    key: 'skill-handstand', group: 'skill', gear: 'none',
    name: tr('Objectif handstand', 'Handstand focus'),
    description: tr('Équilibre au mur et crow, puis force d’épaules', 'Wall balance and crow, then shoulder strength'),
    items: [['wall-handstand', 5, 20, 45, 90, 'skill'], ['crow-pose', 3, 10, 30, 60, 'skill'], ['elevated-pike-push-up', 3, 5, 10], ['wall-plank-hold', 3, 20, 40, 60], ['hollow-hold', 3, 20, 40, 45]],
  },
  // ---- quick
  {
    key: 'short-none', group: 'short', gear: 'none',
    name: tr('Express 15 min', '15-minute express'),
    description: tr('Pour les jours chargés, sans matériel', 'For busy days, no equipment'),
    items: [['push-up', 3, 10, 20, 30], ['squat', 3, 15, 25, 30], ['table-row', 3, 8, 15, 30], ['plank', 2, 30, 60, 30]],
  },
  {
    key: 'short-bar', group: 'short', gear: 'bar',
    name: tr('Express 20 min barre', '20-minute bar express'),
    description: tr('Tractions, dips et relevés de jambes, repos courts', 'Pull-ups, dips and leg raises, short rests'),
    items: [['pull-up', 3, 4, 10, 60], ['dip', 3, 6, 12, 60], ['hanging-leg-raise', 2, 6, 12, 45]],
  },
  // ---- timed formats
  {
    key: 'emom-bar', group: 'timed', gear: 'bar', format: 'emom', minutes: 12,
    name: 'EMOM tractions / dips',
    description: tr('12 minutes : tractions une minute, dips la suivante', '12 minutes: pull-ups one minute, dips the next'),
    items: [['pull-up', 1, 3, 6], ['dip', 1, 5, 10]],
  },
  {
    key: 'emom-none', group: 'timed', gear: 'none', format: 'emom', minutes: 10,
    name: tr('EMOM pompes / squats', 'EMOM push-ups / squats'),
    description: tr('10 minutes au sol, une série au début de chaque minute', '10 minutes on the floor, one set at the top of every minute'),
    items: [['push-up', 1, 8, 12], ['squat', 1, 12, 18]],
  },
  {
    key: 'amrap-bar', group: 'timed', gear: 'bar', format: 'amrap', minutes: 15,
    name: tr('AMRAP street 15 min', '15-minute street AMRAP'),
    description: tr('5 tractions, 10 pompes, 15 squats : le plus de tours possible', '5 pull-ups, 10 push-ups, 15 squats: as many rounds as possible'),
    items: [['pull-up', 1, 5, 5], ['push-up', 1, 10, 10], ['squat', 1, 15, 15]],
  },
  {
    key: 'amrap-none', group: 'timed', gear: 'none', format: 'amrap', minutes: 12,
    name: tr('AMRAP sans matériel 12 min', '12-minute no-equipment AMRAP'),
    description: tr('Burpees, pompes, fentes et mountain climbers', 'Burpees, push-ups, lunges and mountain climbers'),
    items: [['burpee', 1, 5, 5], ['push-up', 1, 10, 10], ['lunge', 1, 12, 12], ['mountain-climber', 1, 20, 20]],
  },
  {
    key: 'pyramid-bar', group: 'timed', gear: 'bar', format: 'pyramid',
    name: tr('Pyramide tractions / dips', 'Pull-up / dip pyramid'),
    description: tr('1, 2, 3… jusqu’au sommet puis on redescend, en alternant', '1, 2, 3… up to the top then back down, alternating'),
    items: [['pull-up', 1, 4, 8, 30], ['dip', 1, 5, 10, 30]],
  },
  {
    key: 'pyramid-none', group: 'timed', gear: 'none', format: 'pyramid',
    name: tr('Pyramide de pompes', 'Push-up pyramid'),
    description: tr('Pompes et pompes pike en pyramide', 'Push-ups and pike push-ups in a pyramid'),
    items: [['push-up', 1, 5, 10, 20], ['pike-push-up', 1, 3, 6, 20]],
  },
  // ---- mobility and cardio
  {
    key: 'mobility', group: 'other', gear: 'none',
    name: tr('Mobilité', 'Mobility'),
    description: tr('Séance douce, 15 minutes', 'Gentle session, 15 minutes'),
    items: [['cat-cow', 2, 8, 12, 15], ['deep-squat-hold', 3, 30, 60, 20], ['pike-stretch', 3, 30, 45, 20], ['shoulder-dislocate', 2, 10, 15, 20], ['bridge', 3, 10, 20, 30]],
  },
  {
    key: 'hiit', group: 'other', gear: 'none',
    name: 'Cardio HIIT',
    description: tr('Intervalles courts, gros effort', 'Short intervals, hard effort'),
    items: [['jumping-jack', 4, 30, 45, 15], ['mountain-climber', 4, 20, 40, 20], ['burpee', 4, 8, 12, 30], ['jump-squat', 4, 10, 15, 30]],
  },
];

// Program templates: routine templates on weekdays (1 = Monday). `weeks`: a goal program with an end;
// `runDays`: also sets the running days (hybrid programs).
export type ProgramTemplate = { key: string; name: string; description: string; days: [number, string][]; color: string; weeks?: number; runDays?: number[]; goal?: boolean };

export const programTemplates = (): ProgramTemplate[] => [
  { key: 'full3', name: tr('Full body 3 jours', 'Full body, 3 days'), description: tr('Lundi, mercredi, vendredi : idéal pour débuter', 'Monday, Wednesday, Friday: ideal to start'), days: [[1, 'full'], [3, 'full'], [5, 'full']], color: 'orange' },
  { key: 'full3-none', name: tr('Full body sans matériel', 'Full body, no equipment'), description: tr('3 jours à la maison', '3 days at home'), days: [[1, 'full-none'], [3, 'full-none'], [5, 'full-none']], color: 'orange' },
  { key: 'ppl3', name: 'Push / Pull / ' + tr('Jambes', 'Legs'), description: tr('3 jours, chaque groupe une fois', '3 days, each group once'), days: [[1, 'push'], [3, 'pull'], [5, 'legs']], color: 'purple' },
  { key: 'ppla', name: 'Push / Pull / ' + tr('Jambes / Abdos', 'Legs / Abs'), description: tr('4 jours, un groupe par séance', '4 days, one group per session'), days: [[1, 'push'], [2, 'pull'], [4, 'legs'], [5, 'abs-bar']], color: 'blue' },
  { key: 'ppl', name: tr('Push / Pull / Jambes ×2', 'Push / Pull / Legs ×2'), description: tr('6 jours, chaque groupe deux fois par semaine', '6 days, each group twice a week'), days: [[1, 'push'], [2, 'pull'], [3, 'legs'], [4, 'push'], [5, 'pull'], [6, 'legs']], color: 'blue' },
  { key: 'upperlower', name: tr('Haut / Bas', 'Upper / Lower'), description: tr('4 jours en alternance', '4 days, alternating'), days: [[1, 'upper'], [2, 'legs'], [4, 'upper'], [5, 'legs']], color: 'green' },
  {
    key: 'hybrid', name: tr('Hybride course + street', 'Hybrid running + street'),
    description: tr('Force lundi et jeudi, gainage vendredi, course mercredi et samedi. Les jambes restent loin de la sortie longue.', 'Strength Monday and Thursday, core Friday, runs Wednesday and Saturday. Legs stay away from the long run.'),
    days: [[1, 'full'], [4, 'upper'], [5, 'core']], runDays: [3, 6], color: 'green',
  },
  {
    key: 'goal-muscleup', goal: true, weeks: 8, name: tr('Premier muscle up (8 semaines)', 'First muscle-up (8 weeks)'),
    description: tr('Fais le test du mois au début et à la fin pour mesurer le chemin.', 'Take the monthly test at the start and the end to see the progress.'),
    days: [[1, 'skill-muscleup'], [3, 'push'], [5, 'pull']], color: 'red',
  },
  {
    key: 'goal-pullups', goal: true, weeks: 6, name: tr('20 tractions (6 semaines)', '20 pull-ups (6 weeks)'),
    description: tr('Volume, pyramide et EMOM pour monter le maximum de tractions.', 'Volume, pyramid and EMOM to raise your max pull-ups.'),
    days: [[1, 'pull'], [3, 'pyramid-bar'], [5, 'emom-bar']], color: 'blue',
  },
  {
    key: 'goal-handstand', goal: true, weeks: 8, name: tr('Handstand libre (8 semaines)', 'Freestanding handstand (8 weeks)'),
    description: tr('Équilibre trois fois par semaine, force d’épaules en complément.', 'Balance three times a week, shoulder strength on top.'),
    days: [[1, 'skill-handstand'], [3, 'push-none'], [5, 'skill-handstand']], color: 'purple',
  },
  {
    key: 'goal-frontlever', goal: true, weeks: 8, name: tr('Front lever (8 semaines)', 'Front lever (8 weeks)'),
    description: tr('Deux séances front lever, une séance push pour équilibrer.', 'Two front lever sessions, one push session for balance.'),
    days: [[1, 'skill-frontlever'], [3, 'push'], [5, 'skill-frontlever']], color: 'orange',
  },
];

export async function createRoutineFromTemplate(db: SQLiteDatabase, key: string, locationId: string | null = null): Promise<{ id: string; swapped: number }> {
  const tpl = routineTemplates().find((t) => t.key === key);
  if (!tpl) throw new Error(tr('Modèle inconnu', 'Unknown template'));
  const { doable } = await makeDoable(db, locationId);
  const exRows = await db.getAllAsync<Exercise>('select * from exercises');
  const ex = new Map(exRows.map((e) => [e.id, e]));
  let swapped = 0;
  const used = new Set<string>();
  const items: ItemDraft[] = [];
  for (const [slug, sets, min, max, rest, phase] of tpl.items) {
    const wanted = `ex.${slug}`;
    const id = doable(wanted);
    if (!id || used.has(id)) continue; // no doable variation, or already in the routine
    if (id !== wanted) swapped++;
    used.add(id);
    const e = ex.get(id)!;
    // a swapped exercise may use another unit (reps vs seconds): keep the template numbers only when units match
    const sameUnit = ex.get(wanted)?.default_unit === e.default_unit;
    const base = defaultItem(e, undefined, true, phase ?? 'strength');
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
  if (tpl.format) await db.runAsync('update routines set format = ?, format_minutes = ? where id = ?', tpl.format, tpl.minutes ?? null, id);
  // every template gets a warm-up and a cool-down matched to the body regions it works
  await generatePhase(db, id, 'warmup');
  await generatePhase(db, id, 'cooldown');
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

export const formatName = (f: RoutineFormat) =>
  f === 'emom' ? 'EMOM' : f === 'amrap' ? 'AMRAP' : f === 'pyramid' ? tr('Pyramide', 'Pyramid') : tr('Séries', 'Sets');

export const formatHint = (f: RoutineFormat) =>
  f === 'emom'
    ? tr('Une série au début de chaque minute, les exercices chacun leur tour. Le reste de la minute sert de repos.', 'One set at the top of every minute, the exercises in turn. The rest of the minute is rest.')
    : f === 'amrap'
      ? tr('Le plus de tours possible dans le temps, sans repos. Mets l’objectif de chaque exercice par tour.', 'As many rounds as possible in the time, no rest. Set each exercise’s target per round.')
      : f === 'pyramid'
        ? tr('1, 2, 3… jusqu’à l’objectif de l’exercice puis on redescend, en alternant les exercices.', '1, 2, 3… up to the exercise target then back down, alternating exercises.')
        : tr('Séries et repos classiques.', 'Classic sets and rests.');

// The format shapes the technique and main work; warm-up and cool-down always run as sets.
export async function setRoutineFormat(db: SQLiteDatabase, id: string, format: RoutineFormat, minutes: number | null) {
  const m = format === 'emom' || format === 'amrap' ? Math.min(60, Math.max(1, minutes ?? 10)) : null;
  await db.runAsync('update routines set format = ?, format_minutes = ?, updated_at = ? where id = ?', format, m, nowIso(), id);
  await refreshEstimate(db, id);
}

export async function renameRoutine(db: SQLiteDatabase, id: string, name: string, description?: string | null) {
  const n = name.trim();
  if (!n) throw new Error(tr('Le nom ne peut pas être vide', 'The name cannot be empty'));
  await db.runAsync('update routines set name = ?, description = ?, updated_at = ? where id = ?', n, description ?? null, nowIso(), id);
}

export async function duplicateRoutine(db: SQLiteDatabase, id: string) {
  const r = await db.getFirstAsync<Routine>('select * from routines where id = ?', id);
  if (!r) throw new Error(tr('Routine introuvable', 'Routine not found'));
  const items = await db.getAllAsync<RoutineItem>('select * from routine_items where routine_id = ? order by position', id);
  return createRoutine(db, `${r.name} (copie)`, 'custom', items.map(({ id: _i, routine_id: _r, position: _p, ...rest }) => rest), r.description ?? undefined);
}

// A routine used by a program (or by planned sessions) is archived instead of deleted, so history stays intact.
export async function deleteRoutine(db: SQLiteDatabase, id: string): Promise<'deleted' | 'archived'> {
  const used = await db.getAllAsync<{ name: string }>(
    'select distinct j.name from journey_slots s join journeys j on j.id = s.journey_id where s.routine_id = ?',
    id,
  );
  if (used.length) throw new Error(tr(`Cette routine est utilisée par : ${used.map((u) => u.name).join(', ')}. Retire-la d’abord de ces programmes.`, `This routine is used by: ${used.map((u) => u.name).join(', ')}. Remove it from those programs first.`));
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
  const r = await db.getFirstAsync<Pick<Routine, 'format' | 'format_minutes'>>('select format, format_minutes from routines where id = ?', routineId);
  // EMOM and AMRAP main work lasts as long as the clock, whatever its sets
  const clock = r?.format === 'emom' || r?.format === 'amrap' ? (r.format_minutes ?? 0) : 0;
  const main = (i: RoutineItem) => i.phase === 'skill' || i.phase === 'strength';
  const counted = clock
    ? items.filter((i) => !main(i))
    : r?.format === 'pyramid'
      ? // a 1..N..1 ladder: 2N-1 steps, N² reps in all
        items.map((i) => (main(i) && i.unit === 'reps' ? { ...i, sets_max: 2 * i.target_max - 1, target_max: i.target_max ** 2 / (2 * i.target_max - 1) } : i))
      : items;
  await db.runAsync('update routines set est_minutes = ?, updated_at = ? where id = ?', items.length ? estimateMinutes(counted) + clock : null, nowIso(), routineId);
}

// ---------- items ----------
export async function addItem(db: SQLiteDatabase, routineId: string, exerciseId: string, phase: Phase = 'strength') {
  const e = await db.getFirstAsync<Exercise>('select * from exercises where id = ?', exerciseId);
  if (!e) throw new Error('Exercice introuvable');
  // one exercise once per routine: sets are logged per exercise, a duplicate would overwrite them
  const dup = await db.getFirstAsync<{ id: string }>('select id from routine_items where routine_id = ? and exercise_id = ?', routineId, exerciseId);
  if (dup) throw new Error(tr(`${e.name} est déjà dans cette routine : augmente plutôt ses séries.`, `${e.name} is already in this routine: add sets to it instead.`));
  const pos = (await db.getFirstAsync<{ p: number | null }>('select max(position) as p from routine_items where routine_id = ?', routineId))?.p ?? -1;
  const it = defaultItem(e, undefined, true, phase);
  const id = uuid();
  await db.runAsync(
    `insert into routine_items (id, routine_id, position, exercise_id, superset_group, unit, sets_min, sets_max, target_min, target_max,
       rest_seconds, inner_rest_seconds, eccentric, resistance, load_kg, rpe_target, notes, style, phase)
     values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'normal', ?)`,
    id, routineId, pos + 1, it.exercise_id, null, it.unit, it.sets_min, it.sets_max, it.target_min, it.target_max,
    it.rest_seconds, null, 0, 'none', null, null, null, phase,
  );
  await refreshEstimate(db, routineId);
  return id;
}

export type ItemFields = Pick<
  RoutineItem,
  'unit' | 'sets_min' | 'sets_max' | 'target_min' | 'target_max' | 'rest_seconds' | 'superset_group' | 'inner_rest_seconds' | 'eccentric' | 'resistance' | 'load_kg' | 'rpe_target' | 'notes' | 'style' | 'phase'
>;

export function validateItem(f: ItemFields): string | null {
  if (f.sets_min < 1 || f.sets_max < f.sets_min) return 'Séries : le maximum doit être au moins égal au minimum.';
  if (f.target_min < 1 || f.target_max < f.target_min) return 'Objectif : le maximum doit être au moins égal au minimum.';
  if (f.sets_max > 20 || f.target_max > 999) return 'Valeur trop grande.';
  if (f.rest_seconds < 0 || f.rest_seconds > 900) return tr('Repos entre 0 et 900 secondes.', 'Rest between 0 and 900 seconds.');
  if (f.resistance !== 'none' && f.resistance !== 'band' && (f.load_kg == null || f.load_kg <= 0)) return tr('Indique la charge en kg.', 'Enter the load in kg.');
  return null;
}

export async function updateItem(db: SQLiteDatabase, itemId: string, f: ItemFields) {
  const err = validateItem(f);
  if (err) throw new Error(err);
  const before = await db.getFirstAsync<{ exercise_id: string; resistance: string; load_kg: number | null }>('select exercise_id, resistance, load_kg from routine_items where id = ?', itemId);
  const load = f.resistance === 'none' || f.resistance === 'band' ? null : f.load_kg;
  await db.runAsync(
    `update routine_items set unit = ?, sets_min = ?, sets_max = ?, target_min = ?, target_max = ?, rest_seconds = ?, superset_group = ?,
       inner_rest_seconds = ?, eccentric = ?, resistance = ?, load_kg = ?, rpe_target = ?, notes = ?, style = ?, phase = ? where id = ?`,
    f.unit, f.sets_min, f.sets_max, f.target_min, f.target_max, f.rest_seconds, f.superset_group,
    f.inner_rest_seconds, f.eccentric, f.resistance, load, f.rpe_target, f.notes?.trim() || null, f.style ?? 'normal', f.phase ?? 'strength', itemId,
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

// Swap with the nearest neighbour above (-1) or below (+1) in the same phase.
// Uses a temporary slot because (routine_id, position) is unique.
export async function moveItem(db: SQLiteDatabase, itemId: string, dir: -1 | 1) {
  const r = await db.getFirstAsync<{ routine_id: string; position: number; phase: Phase }>('select routine_id, position, phase from routine_items where id = ?', itemId);
  if (!r) return;
  const other = await db.getFirstAsync<{ id: string; position: number }>(
    `select id, position from routine_items where routine_id = ? and phase = ? and position ${dir < 0 ? '<' : '>'} ?
     order by position ${dir < 0 ? 'desc' : 'asc'} limit 1`,
    r.routine_id, r.phase, r.position,
  );
  if (!other) return;
  await db.withTransactionAsync(async () => {
    await db.runAsync('update routine_items set position = -1 where id = ?', itemId);
    await db.runAsync('update routine_items set position = ? where id = ?', r.position, other.id);
    await db.runAsync('update routine_items set position = ? where id = ?', other.position, itemId);
  });
}

export const phaseLabel = (p: Phase) =>
  p === 'warmup' ? tr('Échauffement', 'Warm-up') : p === 'skill' ? tr('Technique', 'Technique') : p === 'strength' ? tr('Séance', 'Main work') : tr('Retour au calme', 'Cool-down');

export const phaseHint = (p: Phase) =>
  p === 'warmup'
    ? tr('Monter en température et préparer les articulations.', 'Raise the temperature and prepare the joints.')
    : p === 'skill'
      ? tr('Travail focus sur les figures, frais et propre : peu de répétitions, longs repos.', 'Focused skill work, fresh and clean: few reps, long rests.')
      : p === 'strength'
        ? tr('Le travail de force principal.', 'The main strength work.')
        : tr('Étirements légers pour finir.', 'Light stretches to finish.');

// Easy exercises picked by the body regions the routine works. Order matters: general first, then joints.
const WARMUP: Record<'any' | 'upper' | 'core' | 'lower', string[]> = {
  any: ['ex.jumping-jack'],
  upper: ['ex.wrist-warmup', 'ex.shoulder-dislocate', 'ex.scapular-pull'],
  core: ['ex.cat-cow'],
  lower: ['ex.deep-squat-hold', 'ex.hip-flexor-stretch'],
};
const COOLDOWN: Record<'any' | 'upper' | 'core' | 'lower', string[]> = {
  any: [],
  upper: ['ex.shoulder-stretch-wall'],
  core: ['ex.cat-cow'],
  lower: ['ex.pike-stretch', 'ex.hip-flexor-stretch'],
};

// Fills the warm-up (or cool-down) of a routine from the regions its technique and strength work use.
// Exercises already in the routine are skipped. Returns how many were added.
export async function generatePhase(db: SQLiteDatabase, routineId: string, phase: 'warmup' | 'cooldown'): Promise<number> {
  const regions = await db.getAllAsync<{ body_region: 'upper' | 'core' | 'lower' }>(
    `select distinct m.body_region from routine_items i join exercise_muscles em on em.exercise_id = i.exercise_id
     join muscles m on m.id = em.muscle_id where i.routine_id = ? and i.phase in ('skill','strength')`,
    routineId,
  );
  const table = phase === 'warmup' ? WARMUP : COOLDOWN;
  const ids = [...table.any, ...(['upper', 'core', 'lower'] as const).filter((r) => regions.some((x) => x.body_region === r)).flatMap((r) => table[r])];
  let added = 0;
  for (const id of [...new Set(ids)]) {
    const known = await db.getFirstAsync('select 1 from exercises where id = ?', id);
    const dup = await db.getFirstAsync('select 1 from routine_items where routine_id = ? and exercise_id = ?', routineId, id);
    if (!known || dup) continue;
    await addItem(db, routineId, id, phase);
    added++;
  }
  return added;
}

export async function getItem(db: SQLiteDatabase, itemId: string) {
  return db.getFirstAsync<RoutineItem & { exercise_name: string; default_unit: string; routine_name: string }>(
    `select i.*, e.name as exercise_name, e.default_unit, r.name as routine_name from routine_items i
     join exercises e on e.id = i.exercise_id join routines r on r.id = i.routine_id where i.id = ?`,
    itemId,
  );
}

export const SUPERSET_LABELS = ['A', 'B', 'C', 'D'];

export const styleLabel = (s: RoutineItem['style']) =>
  s === 'explosive' ? tr('Explosif', 'Explosive') : s === 'pause' ? tr('Pause en bas', 'Pause at the bottom') : tr('Normal', 'Normal');

export function itemSummary(it: Pick<RoutineItem, 'sets_min' | 'sets_max' | 'target_min' | 'target_max' | 'unit' | 'rest_seconds' | 'resistance' | 'load_kg' | 'eccentric' | 'superset_group' | 'rpe_target' | 'band'> & { style?: RoutineItem['style'] }) {
  const u = it.unit === 'seconds' ? 's' : tr('rép.', 'reps');
  const sets = it.sets_min === it.sets_max ? `${it.sets_max}` : `${it.sets_min}–${it.sets_max}`;
  const target = it.target_min === it.target_max ? `${it.target_max}` : `${it.target_min}–${it.target_max}`;
  const parts = [`${sets} × ${target} ${u}`, tr(`repos ${it.rest_seconds} s`, `rest ${it.rest_seconds} s`)];
  if (it.resistance === 'weight' && it.load_kg) parts.push(`+${it.load_kg} kg`);
  if (it.resistance === 'counterweight' && it.load_kg) parts.push(tr(`aide ${it.load_kg} kg`, `assist ${it.load_kg} kg`));
  if (it.resistance === 'band') parts.push([tr('élastique', 'band'), it.band].filter(Boolean).join(' '));
  if (it.style && it.style !== 'normal') parts.push(styleLabel(it.style).toLowerCase());
  if (it.eccentric) parts.push(tr('excentrique', 'eccentric'));
  if (it.rpe_target) parts.push(`RPE ${it.rpe_target}`);
  if (it.superset_group != null) parts.push(`superset ${SUPERSET_LABELS[it.superset_group] ?? it.superset_group}`);
  return parts.join(' · ');
}
