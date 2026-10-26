// Mini coach: fixed rules, no AI. Places the user on tiers, checks unlock criteria
// after each workout, and writes short guidance messages.
import type { SQLiteDatabase } from 'expo-sqlite';

import { daysSinceTest, TEST_EVERY_DAYS } from '@/data/measures';
import { addDays, daysBetween, localDate, nowIso, uuid } from '@/data/util';
import { EMPTY_QUIZ, type QuizAnswers } from './quiz';
import { t as tr } from '@/i18n';

// `load`: minimum added weight in kg for a set to count (weighted tiers)
export type Criterion = { exercise_id: string; sets: number; target: number; sessions: number; load?: number };
export type TierRow = { id: string; track_id: string; tier: number; name: string; key_exercise_ids: string; criteria: string; advice: string | null };
export type TrackState = {
  track_id: string;
  slug: string;
  name: string;
  current_tier: number;
  max_tier: number;
  progress: number;
  tier: TierRow | null;
  next: TierRow | null;
};

export async function placeTracks(db: SQLiteDatabase, tiers: Record<string, number>, placedBy: 'quiz' | 'test' | 'manual' = 'quiz') {
  const t = nowIso();
  for (const [slug, tier] of Object.entries(tiers)) {
    await db.runAsync(
      `insert into user_tracks (track_id, current_tier, progress, placed_by, last_checked_at, updated_at)
       values (?, ?, 0, ?, ?, ?)
       on conflict(track_id) do update set current_tier = excluded.current_tier, progress = 0,
         placed_by = excluded.placed_by, last_checked_at = excluded.last_checked_at, updated_at = excluded.updated_at`,
      `tr.${slug}`, tier, placedBy, t, t,
    );
  }
}

export async function getTrackStates(db: SQLiteDatabase): Promise<TrackState[]> {
  const rows = await db.getAllAsync<{ track_id: string; slug: string; name: string; current_tier: number; progress: number; max_tier: number }>(
    `select t.id as track_id, t.slug, t.name, coalesce(u.current_tier, 1) as current_tier, coalesce(u.progress, 0) as progress,
            (select max(tier) from coach_tiers where track_id = t.id) as max_tier
     from coach_tracks t join user_tracks u on u.track_id = t.id order by t.position`,
  );
  const out: TrackState[] = [];
  for (const r of rows) {
    const tier = await db.getFirstAsync<TierRow>('select * from coach_tiers where track_id = ? and tier = ?', r.track_id, r.current_tier);
    const next = await db.getFirstAsync<TierRow>('select * from coach_tiers where track_id = ? and tier = ?', r.track_id, r.current_tier + 1);
    out.push({ ...r, tier, next });
  }
  return out;
}

export async function getTiers(db: SQLiteDatabase, trackId: string) {
  return db.getAllAsync<TierRow>('select * from coach_tiers where track_id = ? order by tier', trackId);
}

// Fraction (0..1) of a tier's criteria met, counting finished sessions since the tier started.
async function tierProgress(db: SQLiteDatabase, trackId: string, tier: TierRow): Promise<number> {
  const since =
    (
      await db.getFirstAsync<{ at: string | null }>(
        `select max(at) as at from (
           select unlocked_at as at from tier_unlocks where track_id = ?
           union all select last_checked_at from user_tracks where track_id = ? and placed_by != 'unlock')`,
        trackId,
        trackId,
      )
    )?.at ?? '1970-01-01T00:00:00Z';
  const criteria: Criterion[] = JSON.parse(tier.criteria);
  let total = 0;
  for (const c of criteria) {
    const rows = await db.getAllAsync<{ session: string; value: number; load_kg: number | null }>(
      `select w.id as session, s.value, s.load_kg from set_logs s join workout_sessions w on w.id = s.workout_session_id
       where s.exercise_id = ? and w.status = 'finished' and w.ended_at >= ?`,
      c.exercise_id, since,
    );
    // a set's credit: reps (or seconds) towards the target, scaled by the load when the tier asks for added weight
    const credit = (r: { value: number; load_kg: number | null }) =>
      Math.min(1, r.value / c.target) * (c.load ? Math.min(1, Math.max(0, r.load_kg ?? 0) / c.load) : 1);
    const bySession = new Map<string, number[]>();
    for (const r of rows) bySession.set(r.session, [...(bySession.get(r.session) ?? []), credit(r)]);
    // a session's score: its best `sets` sets, each as a fraction of the target (1 = criterion met)
    const scores = [...bySession.values()].map((vals) => {
      const best = vals.sort((a, b) => b - a).slice(0, c.sets);
      return best.reduce((sum, v) => sum + v, 0) / c.sets;
    });
    const qualifying = scores.filter((s) => s >= 1).length;
    const bestPartial = Math.max(0, ...scores.filter((s) => s < 1));
    total += qualifying >= c.sessions ? 1 : (qualifying + bestPartial) / c.sessions;
  }
  return criteria.length ? total / criteria.length : 0;
}

export type Unlock = { trackName: string; tier: number; tierName: string };

// Called inside the finish-workout transaction.
export async function evaluateAfterWorkout(db: SQLiteDatabase, sessionId: string): Promise<Unlock[]> {
  const states = await getTrackStates(db);
  const unlocks: Unlock[] = [];
  for (const s of states) {
    if (!s.tier) continue;
    const progress = await tierProgress(db, s.track_id, s.tier);
    if (progress >= 1 && s.next) {
      const t = nowIso();
      await db.runAsync('insert into tier_unlocks (id, track_id, tier, unlocked_at, workout_session_id) values (?, ?, ?, ?, ?)', uuid(), s.track_id, s.next.tier, t, sessionId);
      await db.runAsync("update user_tracks set current_tier = ?, progress = 0, placed_by = 'unlock', updated_at = ? where track_id = ?", s.next.tier, t, s.track_id);
      await db.runAsync("insert into xp_events (id, amount, reason, ref_id, created_at) values (?, 100, 'objective', ?, ?)", uuid(), s.next.id, t);
      await addMessage(db, {
        kind: 'unlock',
        rule: `unlock:${s.next.id}`,
        title: tr(`Palier ${s.next.tier} débloqué : ${s.next.name}`, `Tier ${s.next.tier} unlocked: ${s.next.name}`),
        body: tr(`${s.name} : tu as validé « ${s.tier.name} ». ${s.next.advice ?? ''}`, `${s.name}: you passed “${s.tier.name}”. ${s.next.advice ?? ''}`).trim(),
        action: { label: tr('Mettre à jour mon programme', 'Update my program'), route: '/coach' },
      });
      unlocks.push({ trackName: s.name, tier: s.next.tier, tierName: s.next.name });
    } else {
      await db.runAsync('update user_tracks set progress = ?, updated_at = ? where track_id = ?', Math.min(1, progress), nowIso(), s.track_id);
    }
  }
  return unlocks;
}

export async function addMessage(
  db: SQLiteDatabase,
  m: { kind: 'tip' | 'unlock' | 'checkin' | 'warning' | 'congrats'; rule: string; title: string; body: string; action?: { label: string; route: string; offer?: string; stall?: string } },
) {
  const exists = await db.getFirstAsync<{ id: string }>('select id from coach_messages where rule = ?', m.rule);
  if (exists) return;
  await db.runAsync(
    "insert into coach_messages (id, kind, rule, title, body, action, status, created_at) values (?, ?, ?, ?, ?, ?, 'new', ?)",
    uuid(), m.kind, m.rule, m.title, m.body, m.action ? JSON.stringify(m.action) : null, nowIso(),
  );
}

// Rules checked when the app opens. Each rule has a dated key so it fires at most once per period.
export async function runDailyRules(db: SQLiteDatabase) {
  const today = localDate();
  const week = today.slice(0, 8) + String(Math.floor(Number(today.slice(8)) / 7));

  const missed = await db.getFirstAsync<{ n: number }>(
    "select count(*) as n from planned_sessions where status = 'planned' and scheduled_on < ? and scheduled_on >= ?",
    today, addDays(today, -7),
  );
  if ((missed?.n ?? 0) >= 2) {
    await addMessage(db, {
      kind: 'warning',
      rule: `missed:${week}`,
      title: tr('Deux séances manquées cette semaine', 'Two sessions missed this week'),
      body: tr('Pas grave. Reprends avec la prochaine séance prévue, sans rattraper les autres. Si tu manques de temps, choisis une durée plus courte dans ton programme.', 'No big deal. Pick up with the next planned session without making up the others. Short on time? Choose a shorter session length in your program.'),
      action: { label: tr('Voir mon programme', 'See my program'), route: '/programs' },
    });
  }

  const last = await db.getFirstAsync<{ ended_at: string | null }>("select max(ended_at) as ended_at from workout_sessions where status = 'finished'");
  if (last?.ended_at) {
    const gap = daysBetween(last.ended_at.slice(0, 10), today);
    if (gap > 10) {
      await addMessage(db, {
        kind: 'tip',
        rule: `comeback:${last.ended_at.slice(0, 10)}`,
        title: tr('Bon retour !', 'Welcome back!'),
        body: tr(`Ta dernière séance date de ${gap} jours. Pour la première, vise environ 80 % de tes répétitions habituelles.`, `Your last session was ${gap} days ago. For the first one back, aim for about 80% of your usual reps.`),
      });
    }
  }

  // monthly test: once there is some training to measure, every 4 weeks
  const since = await daysSinceTest(db);
  const trained = await db.getFirstAsync<{ n: number }>("select count(*) as n from workout_sessions where status = 'finished'");
  if ((trained?.n ?? 0) >= 2 && (since == null || since >= TEST_EVERY_DAYS)) {
    await addMessage(db, {
      kind: 'checkin',
      rule: `test:${today.slice(0, 7)}`,
      title: tr('C’est l’heure du test du mois', 'Time for the monthly test'),
      body: tr('Tractions, dips, pompes, squats et L-sit au maximum, plus ton poids : 15 minutes pour mesurer tes progrès.', 'Max pull-ups, dips, push-ups, squats and L-sit, plus your weight: 15 minutes to measure your progress.'),
      action: { label: tr('Faire le test', 'Take the test'), route: '/test' },
    });
  }

  const placed = await db.getFirstAsync<{ at: string | null }>("select min(last_checked_at) as at from user_tracks");
  if (placed?.at && daysBetween(placed.at.slice(0, 10), today) >= 42) {
    await addMessage(db, {
      kind: 'checkin',
      rule: `recheck:${placed.at.slice(0, 10)}`,
      title: tr('Six semaines déjà : on refait le point ?', 'Six weeks already: time for a check-in?'),
      body: tr('Un nouveau test de niveau permet d’ajuster tes paliers si tu as progressé plus vite que prévu.', 'A new level test adjusts your tiers if you progressed faster than planned.'),
      action: { label: tr('Refaire le test', 'Retake the test'), route: '/coach' },
    });
  }
}

export async function getMessages(db: SQLiteDatabase, onlyNew = false) {
  return db.getAllAsync<import('@/data/types').CoachMessage>(
    `select * from coach_messages where status ${onlyNew ? "= 'new'" : "in ('new','read')"} order by created_at desc limit 20`,
  );
}

export async function setMessageStatus(db: SQLiteDatabase, id: string, status: 'read' | 'dismissed') {
  await db.runAsync('update coach_messages set status = ? where id = ?', status, id);
}

// The coach follows exactly these tracks after a re-check: placed tracks are updated, others dropped.
export async function replaceTracks(db: SQLiteDatabase, tiers: Record<string, number>, quiz: QuizAnswers) {
  await db.withTransactionAsync(async () => {
    await placeTracks(db, tiers, 'quiz');
    const keep = Object.keys(tiers).map((s) => `tr.${s}`);
    await db.runAsync(`delete from user_tracks where track_id not in (${keep.map(() => '?').join(', ')})`, ...keep);
    await db.runAsync('insert into assessments (id, taken_at, answers) values (?, ?, ?)', uuid(), nowIso(), JSON.stringify({ quiz, tiers }));
  });
}

// Last level-check answers, to prefill the next re-check (older assessments stored only tiers).
export async function lastQuiz(db: SQLiteDatabase): Promise<QuizAnswers> {
  const row = await db.getFirstAsync<{ answers: string }>('select answers from assessments order by taken_at desc limit 1');
  try {
    const parsed = row ? JSON.parse(row.answers) : null;
    return parsed?.quiz ? { ...EMPTY_QUIZ, ...parsed.quiz } : EMPTY_QUIZ;
  } catch {
    return EMPTY_QUIZ;
  }
}
