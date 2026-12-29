// Import of a ready-made program file (format in docs/import-programme.md): routines, new exercises,
// and the weekdays they go on. Only inserts, plus pausing the other active programs when asked:
// no session, set, record or existing routine is changed.
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';

import { estimateMinutes, materialize } from './programs';
import type { Phase, RoutineItem } from './types';
import { localDate, nowIso, uuid } from './util';

export type ProgramFile = {
  tuckr: 'programme';
  version: 1;
  nom: string;
  description?: string;
  debut?: string; // YYYY-MM-DD, today when absent
  semaines?: number; // absent = open-ended
  couleur?: string;
  pause_autres?: boolean; // default true
  exercices?: { slug: string; nom: string; unite?: 'reps' | 'secondes'; categorie?: string; description?: string; muscles?: string[]; difficulte?: number }[];
  seances: { cle: string; nom: string; description?: string; minutes?: number; pratique?: boolean; ailleurs?: string; apres_ailleurs?: string; exos: FileItem[] }[];
  jours: Record<string, string | string[] | null>;
};

type FileItem = {
  exo: string;
  phase?: string;
  series: number;
  reps?: number | [number, number];
  secondes?: number | [number, number];
  repos?: number;
  circuit?: string;
  repos_circuit?: number;
  lest_kg?: number;
  elastique?: string; // label of the band, e.g. "violet"
  rpe?: number;
  style?: string;
  notes?: string;
};

const PHASE: Record<string, Phase> = {
  echauffement: 'warmup', 'échauffement': 'warmup', warmup: 'warmup',
  technique: 'skill', skill: 'skill',
  force: 'strength', strength: 'strength',
  retour: 'cooldown', 'retour-au-calme': 'cooldown', cooldown: 'cooldown',
};
const STYLE: Record<string, RoutineItem['style']> = { normal: 'normal', explosif: 'explosive', explosive: 'explosive', pause: 'pause' };
const DAYS: Record<string, number> = { lun: 1, mar: 2, mer: 3, jeu: 4, ven: 5, sam: 6, dim: 7 };
const CATEGORIES = ['strength', 'flexibility', 'balance', 'cardio', 'skill', 'other'];
const COLORS = ['blue', 'indigo', 'orange', 'green', 'purple', 'red'];

const isInt = (v: unknown, min: number) => Number.isInteger(v) && (v as number) >= min;
const dayKey = (k: string) => (/^[1-7]$/.test(k) ? Number(k) : DAYS[k.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').slice(0, 3)]);

// Checks the whole file and returns every problem at once, in French, so the coach can fix it in one go.
export function validateProgram(raw: unknown): ProgramFile {
  const p = raw as ProgramFile;
  if ((raw as { app?: string })?.app) throw new Error('Ce fichier est une sauvegarde complète : restaure-la depuis Réglages.');
  if (!p || p.tuckr !== 'programme') throw new Error('Ce fichier n’est pas un programme Tuckr (il manque "tuckr": "programme").');
  if (p.version !== 1) throw new Error(`Version de programme ${p.version} inconnue : mets l’application à jour.`);
  const errs: string[] = [];
  if (!p.nom?.trim()) errs.push('« nom » du programme manquant.');
  if (p.debut != null && !/^\d{4}-\d{2}-\d{2}$/.test(p.debut)) errs.push('« debut » doit être une date AAAA-MM-JJ.');
  if (p.semaines != null && !isInt(p.semaines, 1)) errs.push('« semaines » doit être un entier ≥ 1.');
  if (p.couleur != null && !COLORS.includes(p.couleur)) errs.push(`« couleur » doit être : ${COLORS.join(', ')}.`);
  for (const e of p.exercices ?? []) {
    const at = `Exercice « ${e.slug} »`;
    if (!/^[a-z0-9-]+$/.test(e.slug ?? '')) errs.push(`${at} : slug en minuscules, chiffres et tirets.`);
    if (!e.nom?.trim()) errs.push(`${at} : « nom » manquant.`);
    if (e.unite != null && e.unite !== 'reps' && e.unite !== 'secondes') errs.push(`${at} : « unite » = reps ou secondes.`);
    if (e.categorie != null && !CATEGORIES.includes(e.categorie)) errs.push(`${at} : « categorie » = ${CATEGORIES.join(', ')}.`);
    if (e.difficulte != null && !(isInt(e.difficulte, 1) && e.difficulte <= 10)) errs.push(`${at} : « difficulte » entre 1 et 10.`);
  }
  if (!Array.isArray(p.seances) || !p.seances.length) errs.push('« seances » doit contenir au moins une séance.');
  const keys = new Set<string>();
  for (const s of p.seances ?? []) {
    const at = `Séance « ${s.cle ?? s.nom} »`;
    if (!s.cle) errs.push(`${at} : « cle » manquante.`);
    else if (keys.has(s.cle)) errs.push(`${at} : « cle » en double.`);
    keys.add(s.cle);
    if (!s.nom?.trim()) errs.push(`${at} : « nom » manquant.`);
    if (s.minutes != null && !isInt(s.minutes, 1)) errs.push(`${at} : « minutes » entier ≥ 1.`);
    if (!Array.isArray(s.exos) || !s.exos.length) errs.push(`${at} : « exos » vide.`);
    for (const [n, it] of (s.exos ?? []).entries()) {
      const w = `${at}, exo ${n + 1} (${it.exo})`;
      if (!it.exo) errs.push(`${w} : « exo » manquant.`);
      if (!isInt(it.series, 1)) errs.push(`${w} : « series » entier ≥ 1.`);
      const target = it.secondes ?? it.reps;
      if ((it.reps == null) === (it.secondes == null)) errs.push(`${w} : mets soit « reps », soit « secondes ».`);
      else {
        const [min, max] = Array.isArray(target) ? target : [target, target];
        if (!isInt(min, 1) || !isInt(max, 1) || max! < min!) errs.push(`${w} : objectif invalide (nombre ≥ 1 ou [min, max]).`);
      }
      if (it.phase != null && !PHASE[it.phase]) errs.push(`${w} : « phase » = echauffement, technique, force ou retour.`);
      if (it.style != null && !STYLE[it.style]) errs.push(`${w} : « style » = normal, explosif ou pause.`);
      if (it.repos != null && !isInt(it.repos, 0)) errs.push(`${w} : « repos » en secondes, ≥ 0.`);
      if (it.repos_circuit != null && !isInt(it.repos_circuit, 0)) errs.push(`${w} : « repos_circuit » en secondes, ≥ 0.`);
      if (it.circuit != null && !/^[A-Za-z]$/.test(it.circuit)) errs.push(`${w} : « circuit » = une lettre (A, B…).`);
      if (it.lest_kg != null && !(typeof it.lest_kg === 'number' && it.lest_kg > 0)) errs.push(`${w} : « lest_kg » > 0.`);
      if (it.elastique != null && (typeof it.elastique !== 'string' || !it.elastique.trim() || it.lest_kg != null)) errs.push(`${w} : « elastique » est un nom (violet, léger…), sans « lest_kg ».`);
      if (it.rpe != null && !(typeof it.rpe === 'number' && it.rpe >= 1 && it.rpe <= 10)) errs.push(`${w} : « rpe » entre 1 et 10.`);
    }
  }
  for (const s of p.seances ?? []) {
    for (const f of ['ailleurs', 'apres_ailleurs'] as const) {
      if (s[f] != null && (s[f] === s.cle || !keys.has(s[f]))) errs.push(`Séance « ${s.cle} » : « ${f} » doit être la « cle » d’une autre séance.`);
    }
  }
  if (!p.jours || typeof p.jours !== 'object') errs.push('« jours » manquant.');
  for (const [k, v] of Object.entries(p.jours ?? {})) {
    if (!dayKey(k)) errs.push(`Jour « ${k} » inconnu (lun, mar, mer, jeu, ven, sam, dim).`);
    for (const c of v == null ? [] : Array.isArray(v) ? v : [v]) if (!keys.has(c)) errs.push(`Jour « ${k} » : séance « ${c} » absente de « seances ».`);
  }
  if (errs.length) throw new Error(`Programme invalide :\n• ${errs.join('\n• ')}`);
  return p;
}

export async function pickProgramFile(): Promise<ProgramFile | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', '*/*'], copyToCacheDirectory: true });
  if (res.canceled || !res.assets?.length) return null;
  const asset = res.assets[0];
  const text = process.env.EXPO_OS === 'web' && asset.file ? await asset.file.text() : await new File(asset.uri).text();
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    throw new Error(`Fichier JSON illisible : ${(e as Error).message}`);
  }
  return validateProgram(raw);
}

// Exercise slug -> id of an exercise already in the app, or null when the file declares it as new.
async function resolveExercises(db: SQLiteDatabase, p: ProgramFile) {
  const declared = new Map((p.exercices ?? []).map((e) => [e.slug, e]));
  const found = new Map<string, { id: string; default_unit: 'reps' | 'seconds' } | null>();
  const missing: string[] = [];
  for (const slug of new Set(p.seances.flatMap((s) => s.exos.map((i) => i.exo)))) {
    const row = await db.getFirstAsync<{ id: string; default_unit: 'reps' | 'seconds' }>('select id, default_unit from exercises where slug = ?', slug);
    if (row) found.set(slug, row);
    else if (declared.has(slug)) found.set(slug, null);
    else missing.push(slug);
  }
  if (missing.length) throw new Error(`Exercices inconnus de l’app (ajoute-les dans « exercices ») : ${missing.join(', ')}.`);
  return { found, declared };
}

export async function previewProgram(db: SQLiteDatabase, p: ProgramFile) {
  const { found } = await resolveExercises(db, p);
  const fresh = [...found].filter(([, v]) => !v).map(([k]) => k);
  const days = Object.entries(p.jours)
    .filter(([, v]) => v != null && (!Array.isArray(v) || v.length))
    .sort(([a], [b]) => dayKey(a) - dayKey(b))
    .map(([k, v]) => `${k} : ${[v].flat().map((c) => p.seances.find((s) => s.cle === c)!.nom).join(' + ')}`);
  const twoPlaces = p.seances.filter((s) => s.ailleurs).map((s) => s.nom);
  const active = await db.getFirstAsync<{ n: number }>("select count(*) as n from journeys where status = 'active'");
  return [
    `${p.seances.length} séance${p.seances.length > 1 ? 's' : ''}, ${fresh.length} ${fresh.length > 1 ? 'nouveaux exercices' : 'nouvel exercice'}.`,
    `Début ${p.debut ?? localDate()}${p.semaines ? `, ${p.semaines} semaines` : ', sans fin'}.`,
    ...days,
    twoPlaces.length ? `Avec une version chez ta copine : ${twoPlaces.join(', ')}.` : '',
    p.pause_autres !== false && active?.n ? `Tes autres programmes actifs (${active.n}) seront mis en pause : tu pourras les réactiver.` : '',
  ].filter(Boolean).join('\n');
}

export async function importProgram(db: SQLiteDatabase, p: ProgramFile): Promise<string> {
  const { found, declared } = await resolveExercises(db, p);
  const t = nowIso();
  const journeyId = uuid();
  await db.withTransactionAsync(async () => {
    for (const [slug, row] of found) {
      if (row) continue;
      const e = declared.get(slug)!;
      const unit = e.unite === 'secondes' ? 'seconds' : 'reps';
      const id = `custom.${slug}`;
      await db.runAsync(
        `insert into exercises (id, slug, name, description, category, discipline, difficulty, default_unit, is_custom, created_at, updated_at)
         values (?, ?, ?, ?, ?, 'calisthenics', ?, ?, 1, ?, ?)`,
        id, slug, e.nom, e.description ?? null, e.categorie ?? 'strength', e.difficulte ?? 3, unit, t, t,
      );
      for (const [i, m] of (e.muscles ?? []).entries()) {
        await db.runAsync('insert or ignore into exercise_muscles (exercise_id, muscle_id, is_primary) select ?, id, ? from muscles where slug = ?', id, i < 2 ? 1 : 0, m);
      }
      found.set(slug, { id, default_unit: unit });
    }

    const routineIds = new Map<string, string>();
    for (const s of p.seances) {
      const id = uuid();
      routineIds.set(s.cle, id);
      const items = s.exos.map((it) => {
        const seconds = it.secondes != null;
        const target = (seconds ? it.secondes : it.reps)!;
        const [min, max] = Array.isArray(target) ? target : [target, target];
        const group = it.circuit ? it.circuit.toUpperCase().charCodeAt(0) - 65 : null;
        return {
          exercise_id: found.get(it.exo)!.id, superset_group: group, unit: seconds ? 'seconds' : 'reps', sets: it.series, min, max,
          rest: it.repos ?? 90, inner: group != null ? (it.repos_circuit ?? 30) : null, load: it.lest_kg ?? null, band: it.elastique?.trim() ?? null, rpe: it.rpe ?? null,
          notes: it.notes ?? null, style: STYLE[it.style ?? 'normal'], phase: PHASE[it.phase ?? 'force'],
        } as const;
      });
      const minutes = s.minutes ?? estimateMinutes(items.map((i) => ({ sets_max: i.sets, unit: i.unit, target_max: i.max, rest_seconds: i.rest })));
      await db.runAsync(
        `insert into routines (id, name, description, source, est_minutes, format, practice, created_at, updated_at)
         values (?, ?, ?, 'imported', ?, 'sets', ?, ?, ?)`,
        id, s.nom, s.description ?? null, minutes, s.pratique ? 1 : 0, t, t,
      );
      for (const [pos, i] of items.entries()) {
        await db.runAsync(
          `insert into routine_items (id, routine_id, position, exercise_id, superset_group, unit, sets_min, sets_max, target_min, target_max,
             rest_seconds, inner_rest_seconds, eccentric, resistance, load_kg, rpe_target, notes, style, phase, band)
           values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?)`,
          uuid(), id, pos, i.exercise_id, i.superset_group, i.unit, i.sets, i.sets, i.min, i.max,
          i.rest, i.inner, i.load ? 'weight' : i.band ? 'band' : 'none', i.load, i.rpe, i.notes, i.style, i.phase, i.band,
        );
      }
    }

    for (const s of p.seances) {
      if (!s.ailleurs && !s.apres_ailleurs) continue;
      await db.runAsync(
        'update routines set away_routine_id = ?, catchup_routine_id = ? where id = ?',
        routineIds.get(s.ailleurs ?? '') ?? null, routineIds.get(s.apres_ailleurs ?? '') ?? null, routineIds.get(s.cle)!,
      );
    }

    const slots = Object.entries(p.jours).flatMap(([k, v]) => [v ?? []].flat().map((c, pos) => ({ day: dayKey(k), routine: routineIds.get(c)!, pos })));
    const weekdays = [...new Set(slots.map((s) => s.day))].sort();
    await db.runAsync(
      `insert into journeys (id, name, description, source, status, schedule_kind, weekdays, duration_weeks, progression_mode, start_date, color, created_at, updated_at)
       values (?, ?, ?, 'imported', 'active', 'weekdays', ?, ?, 'auto', ?, ?, ?, ?)`,
      journeyId, p.nom, p.description ?? null, JSON.stringify(weekdays), p.semaines ?? null, p.debut ?? localDate(), p.couleur ?? null, t, t,
    );
    for (const s of slots) {
      await db.runAsync('insert into journey_slots (id, journey_id, week_from, day_key, routine_id, position) values (?, ?, 1, ?, ?, ?)', uuid(), journeyId, s.day, s.routine, s.pos);
    }
    if (p.pause_autres !== false) await db.runAsync("update journeys set status = 'paused', updated_at = ? where status = 'active' and id != ?", t, journeyId);
    await materialize(db, journeyId);
  });
  return journeyId;
}
