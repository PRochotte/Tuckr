// Self-check for the migration, the program import, the two places and the progression, on a real SQLite:
//   node --experimental-strip-types scripts/check-training.mjs [program.json]
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { DatabaseSync } from 'node:sqlite';

process.env.EXPO_OS = 'android';
process.env.TZ = 'Europe/Paris';

// '@/x' and extensionless imports as Metro resolves them; native modules and the JSX i18n file are stubbed
const src = new URL('../src/', import.meta.url);
const stub = (code) => ({ url: `data:text/javascript,${encodeURIComponent(code)}`, shortCircuit: true });
registerHooks({
  resolve(spec, ctx, next) {
    if (spec === '@/i18n') return stub("export const t = (fr) => fr; export const getLang = () => 'fr'; export const locale = () => 'fr-FR';");
    if (spec.startsWith('expo-') || spec === 'react-native') return stub("export const File = 0, Directory = 0, Paths = 0, Platform = { OS: 'android' }; export const randomUUID = () => crypto.randomUUID();");
    const url = spec.startsWith('@/') ? new URL(spec.slice(2), src).href : spec.startsWith('.') ? new URL(spec, ctx.parentURL).href : null;
    return next(url && !/\.\w+$/.test(url) ? `${url}.ts` : spec.startsWith('@/') ? url : spec, ctx);
  },
});

function open() {
  const raw = new DatabaseSync(':memory:');
  const db = {
    raw,
    execAsync: async (sql) => raw.exec(sql),
    runAsync: async (sql, ...p) => raw.prepare(sql).run(...p),
    getFirstAsync: async (sql, ...p) => raw.prepare(sql).get(...p) ?? null,
    getAllAsync: async (sql, ...p) => raw.prepare(sql).all(...p),
    async withTransactionAsync(fn) {
      raw.exec('begin');
      try {
        await fn();
        raw.exec('commit');
      } catch (e) {
        raw.exec('rollback');
        throw e;
      }
    },
  };
  return db;
}

const { migrateDbIfNeeded, SCHEMA_VERSION } = await import('../src/db/migrate.ts');
const { SCHEMA_LATEST } = await import('../src/db/schema.ts');
const { importProgram, previewProgram, validateProgram } = await import('../src/data/importProgram.ts');
const { finishWorkout, getWorkout, logSet, routineForPlace, saveSessionNotes, startWorkout } = await import('../src/data/workouts.ts');
const { buildBackup, restoreBackup } = await import('../src/data/backup.ts');
const { addDays, localDate, weekday } = await import('../src/data/util.ts');

// ---------- a v9 database with history goes to the latest version and keeps everything
const db = open();
await migrateDbIfNeeded(db);
db.raw.exec(`
  alter table routines drop column away_routine_id; alter table routines drop column catchup_routine_id;
  alter table routine_items drop column band; alter table set_logs drop column band;
  alter table workout_sessions drop column place; alter table workout_sessions drop column fatigue;
  insert into workout_sessions (id, routine_id, routine_name, started_at, status) values ('old', 'bloc1-pull', 'Bloc 1 · Pull', '2026-12-01T17:00:00Z', 'finished');
  insert into set_logs (id, workout_session_id, exercise_id, set_no, unit, value, logged_at) values ('s1', 'old', 'ex.pull-up', 1, 'reps', 9, '2026-12-01T17:05:00Z');
  insert into exercise_progress (exercise_id, next_target, next_load, streak_success, updated_at) values ('ex.pull-up', 9, 12.5, 1, '2026-12-01T18:00:00Z');
  PRAGMA user_version = 9;`);
const count = (table) => db.raw.prepare(`select count(*) as n from ${table}`).get().n;
const before = ['routines', 'routine_items', 'workout_sessions', 'set_logs', 'exercise_progress'].map(count);
await migrateDbIfNeeded(db);
assert.equal(db.raw.prepare('PRAGMA user_version').get().user_version, SCHEMA_VERSION);
assert.deepEqual(['routines', 'routine_items', 'workout_sessions', 'set_logs', 'exercise_progress'].map(count), before);
assert.equal(db.raw.prepare("select value from set_logs where id = 's1'").get().value, 9);
// a migrated database and a fresh install end up with the same columns
const fresh = new DatabaseSync(':memory:');
fresh.exec(SCHEMA_LATEST);
for (const t of ['routines', 'routine_items', 'workout_sessions', 'set_logs']) {
  const cols = (d) => d.prepare(`select name from pragma_table_info('${t}') order by name`).all().map((c) => c.name);
  assert.deepEqual(cols(db.raw), cols(fresh), t);
}

// ---------- import: a pull day with a version away from home and a catch-up version
const monday = addDays(localDate(), 8 - weekday(localDate()));
const pull = (cle, exos, extra = {}) => ({ cle, nom: cle, exos, ...extra });
const hold = { exo: 'tuck-front-lever', series: 2, secondes: [4, 6] };
const fixture = {
  tuckr: 'programme', version: 1, nom: 'Test', debut: monday, semaines: 5,
  seances: [
    pull('mon', [hold, { exo: 'pull-up', series: 2, reps: [3, 5], lest_kg: 5 }], { ailleurs: 'mon-away' }),
    pull('mon-away', [{ exo: 'front-lever-raise', series: 1, reps: 3, elastique: 'violet' }]),
    pull('thu', [hold], { ailleurs: 'mon-away', apres_ailleurs: 'thu-catchup' }),
    pull('thu-catchup', [{ exo: 'pull-up', series: 2, reps: [3, 5], lest_kg: 5 }]),
  ],
  jours: { lun: 'mon', jeu: 'thu' },
};
assert.throws(() => validateProgram({ ...fixture, seances: [pull('mon', [hold], { ailleurs: 'nope' })], jours: { lun: 'mon' } }), /ailleurs/);
const journey = await importProgram(db, validateProgram(fixture));
const plan = db.raw.prepare('select p.id, p.scheduled_on, r.name from planned_sessions p join routines r on r.id = p.routine_id where p.journey_id = ? order by scheduled_on').all(journey);
assert.equal(plan.length, 10); // 5 weeks, 2 days: the other versions are not planned on their own
const name = (id) => db.raw.prepare('select name from routines where id = ?').get(id).name;

async function train(planned, place, { short = false, rpe = null } = {}) {
  const id = await startWorkout(db, { routineId: await routineForPlace(db, planned.id, place === 'away'), plannedSessionId: planned.id, place });
  const w = await getWorkout(db, id);
  for (const it of w.plan) for (let s = 1; s <= it.sets_max; s++) await logSet(db, id, it, s, it.next_target - (short ? 1 : 0), rpe);
  return { id, plan: w.plan, routine: w.session.routine_name, summary: await finishWorkout(db, id) };
}
const status = (p) => db.raw.prepare('select status from planned_sessions where id = ?').get(p.id).status;
const target = (r, id) => r.plan.find((i) => i.exercise_id === id).next_target;

// opened at home by mistake, then away: only the right one stays, and the same program day is ticked
const wrong = await startWorkout(db, { routineId: await routineForPlace(db, plan[0].id, false), plannedSessionId: plan[0].id, place: 'home' });
const w1 = await train(plan[0], 'away');
assert.equal(w1.routine, 'mon-away');
assert.equal(db.raw.prepare('select status from workout_sessions where id = ?').get(wrong).status, 'abandoned');
assert.equal(status(plan[0]), 'done');
assert.deepEqual({ ...db.raw.prepare('select w.place, s.band from set_logs s join workout_sessions w on w.id = s.workout_session_id where w.id = ?').get(w1.id) }, { place: 'away', band: 'violet' });
// Monday away: Thursday at home becomes the catch-up version, Thursday away stays the away one
assert.equal(name(await routineForPlace(db, plan[1].id, false)), 'thu-catchup');
assert.equal(name(await routineForPlace(db, plan[1].id, true)), 'mon-away');

// ---------- progression: 2 clean sessions in a row, then +1 on every set
const PULL = 'ex.pull-up', TUCK = 'ex.tuck-front-lever';
const a = await train(plan[1], 'home');
assert.equal(target(a, PULL), 3); // starts where the program says, not at the 9 reps and 12.5 kg of the old one
assert.equal(a.plan[0].load_kg, 5);
assert.equal(a.summary.progressed.length, 0); // and the clean session of the old program does not count
const b = await train(plan[2], 'home');
assert.equal(name(await routineForPlace(db, plan[3].id, false)), 'thu'); // Monday at home: usual Thursday
assert.equal(target(b, PULL), 3);
assert.equal(target(b, TUCK), 4);
const c = await train(plan[3], 'home');
assert.equal(target(c, TUCK), 4);
const d = await train(plan[4], 'home');
assert.equal(target(d, PULL), 4);
assert.equal(target(d, TUCK), 5); // +1 s, not +5 s
const e = await train(plan[5], 'home', { rpe: 9 }); // reached, but too hard: the streak starts over
const f = await train(plan[6], 'home');
assert.deepEqual([target(e, TUCK), target(f, TUCK)], [5, 5]);
assert.equal(target(await train(plan[7], 'home'), TUCK), 5);
const g = await train(plan[8], 'home', { short: true });
assert.equal(target(g, TUCK), 6);
assert.equal(target(await train(plan[9], 'home'), TUCK), 5); // short: restarts from what was done

// ---------- end of session, then backup and restore (versions point at each other in any order)
await saveSessionNotes(db, w1.id, '', [], 6);
assert.deepEqual({ ...db.raw.prepare('select pain, fatigue from workout_sessions where id = ?').get(w1.id) }, { pain: '', fatigue: 6 });
const backup = JSON.parse(JSON.stringify(await buildBackup(db)));
const other = open();
await migrateDbIfNeeded(other);
await restoreBackup(other, backup);
const after = await buildBackup(other);
for (const t of Object.keys(backup.tables)) if (t !== 'backup_log') assert.deepEqual(after.tables[t].map((r) => ({ ...r })), backup.tables[t], t);
// a v9 backup (no new columns) restores too
const v9 = structuredClone(backup);
v9.schema_version = 9;
for (const r of v9.tables.routines) { delete r.away_routine_id; delete r.catchup_routine_id; }
for (const r of v9.tables.workout_sessions) { delete r.place; delete r.fatigue; }
for (const r of [...v9.tables.set_logs, ...v9.tables.routine_items]) delete r.band;
await restoreBackup(other, v9);
assert.equal(other.raw.prepare('select count(*) as n from set_logs').get().n, backup.tables.set_logs.length);

// ---------- a program file given on the command line imports cleanly
if (process.argv[2]) {
  const p = validateProgram(JSON.parse(readFileSync(process.argv[2], 'utf8')));
  console.log(await previewProgram(db, p));
  const id = await importProgram(db, p);
  for (const s of db.raw.prepare("select r.name, r.est_minutes, a.name as away, c.name as catchup from routines r left join routines a on a.id = r.away_routine_id left join routines c on c.id = r.catchup_routine_id where r.source = 'imported' and r.created_at >= (select created_at from journeys where id = ?)").all(id)) console.log(' ', { ...s });
  const planned = db.raw.prepare('select min(scheduled_on) as first, max(scheduled_on) as last, count(*) as n from planned_sessions where journey_id = ?').get(id);
  console.log(' ', { ...planned });
}
console.log('training: ok');
