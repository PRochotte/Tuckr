// Development only: fills ~10 weeks of history so the progress charts can be checked.
// Sessions go through the real start/log/finish code, then their timestamps are moved back in time.
import type { SQLiteDatabase } from 'expo-sqlite';

import { finishWorkout, getWorkout, logSet, startWorkout } from './workouts';
import { t as tr } from '@/i18n';

export async function generateDemoHistory(db: SQLiteDatabase, sessions = 20) {
  const routines = await db.getAllAsync<{ id: string }>(
    'select r.id from routines r where r.is_archived = 0 and exists (select 1 from routine_items i where i.routine_id = r.id) limit 3',
  );
  if (!routines.length) throw new Error(tr('Crée d’abord une routine avec des exercices.', 'Create a routine with exercises first.'));
  const day = 86400000;
  for (let k = sessions; k >= 1; k--) {
    const routineId = routines[k % routines.length].id;
    const marker = new Date().toISOString();
    const id = await startWorkout(db, { routineId, plannedSessionId: null });
    const w = await getWorkout(db, id);
    if (!w) continue;
    const progress = sessions - k; // later sessions are a little stronger
    for (const item of w.plan) {
      for (let s = 1; s <= item.sets_max; s++) {
        const base = item.target_min + Math.floor(progress / 3) * (item.unit === 'seconds' ? 5 : 1);
        const noise = Math.floor(Math.random() * 3) - 1 - (s - 1); // fatigue over the sets
        await logSet(db, id, item, s, Math.max(1, base + noise), 6 + (s % 3)); // RPE 6-8: progression allowed
      }
    }
    await finishWorkout(db, id);
    const start = new Date(Date.now() - Math.round(k * 3.5 * day) - 3600000);
    const end = new Date(start.getTime() + (25 + Math.floor(Math.random() * 20)) * 60000);
    await db.runAsync('update workout_sessions set started_at = ?, ended_at = ? where id = ?', start.toISOString(), end.toISOString(), id);
    await db.runAsync('update set_logs set logged_at = ? where workout_session_id = ?', end.toISOString(), id);
    await db.runAsync('update personal_records set achieved_at = ? where achieved_at >= ?', end.toISOString(), marker);
    await db.runAsync('update xp_events set created_at = ? where created_at >= ?', end.toISOString(), marker);
  }
}
