import type { SQLiteDatabase } from 'expo-sqlite';

import { placeTracks } from '@/coach/engine';
import { experienceFromTiers } from '@/coach/quiz';
import { generateProgram } from './programs';
import type { Profile } from './types';
import { nowIso, uuid } from './util';

export async function getProfile(db: SQLiteDatabase) {
  return db.getFirstAsync<Profile>('select * from profile where id = 1');
}

export async function updateProfile(db: SQLiteDatabase, fields: Partial<Pick<Profile, 'display_name' | 'audio_autoplay'>>) {
  for (const [k, v] of Object.entries(fields)) {
    await db.runAsync(`update profile set ${k} = ?, updated_at = ? where id = 1`, v as string | number | null, nowIso());
  }
}

export type OnboardingAnswers = {
  name: string;
  tiers: Record<string, number>; // track slug -> tier
  quiz?: unknown; // raw level-check answers, kept for the next re-check
  location: { name: string; kind: 'home' | 'gym' | 'park' | 'other'; equipment: string[] };
  objectives: string[]; // objective slugs
  weekdays: number[];
  minutes: number;
};

// Saves the Quick Start answers and creates the first program, all or nothing.
export async function completeOnboarding(db: SQLiteDatabase, a: OnboardingAnswers) {
  await db.withTransactionAsync(async () => {
    const t = nowIso();
    await db.runAsync(
      'update profile set display_name = ?, experience = ?, onboarding_done = 1, updated_at = ? where id = 1',
      a.name.trim() || null, experienceFromTiers(a.tiers), t,
    );
    await db.runAsync('insert into assessments (id, taken_at, answers) values (?, ?, ?)', uuid(), t, JSON.stringify({ quiz: a.quiz ?? null, tiers: a.tiers }));
    await placeTracks(db, a.tiers, 'quiz');

    const locId = uuid();
    await db.runAsync('insert into locations (id, name, kind, is_default, created_at, updated_at) values (?, ?, ?, 1, ?, ?)', locId, a.location.name, a.location.kind, t, t);
    for (const eq of a.location.equipment) {
      await db.runAsync('insert or ignore into location_equipment (location_id, equipment_id) values (?, ?)', locId, eq);
    }
    for (const o of a.objectives) {
      await db.runAsync('insert or replace into user_objectives (objective_id, is_active, is_visible, mastery_step, updated_at) values (?, 1, 1, 0, ?)', `ob.${o}`, t);
    }
    await generateProgram(db, { weekdays: a.weekdays, minutes: a.minutes });
  });
}
