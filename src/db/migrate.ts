import type { SQLiteDatabase } from 'expo-sqlite';

import { SCHEMA_LATEST } from './schema';
import { seedBlock1 } from './block1';
import { seedCatalog } from './seed';

export const DATABASE_NAME = 'training.db';
export const SCHEMA_VERSION = 10;

// Runs once per app start, before any screen reads the database.
// Fresh installs get the latest schema in one go; older databases run the steps they miss.
export async function migrateDbIfNeeded(db: SQLiteDatabase) {
  await db.execAsync('PRAGMA foreign_keys = ON;');
  if (process.env.EXPO_OS !== 'web') await db.execAsync('PRAGMA journal_mode = WAL;');

  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const version = row?.user_version ?? 0;
  if (version >= SCHEMA_VERSION) return;

  await db.withTransactionAsync(async () => {
    if (version === 0) {
      await db.execAsync(SCHEMA_LATEST);
      await seedCatalog(db);
      const t = new Date().toISOString();
      await db.runAsync(
        'insert into profile (id, timezone, created_at, updated_at) values (1, ?, ?, ?)',
        Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'UTC',
        t,
        t,
      );
      await seedBlock1(db);
      return;
    }
    if (version < 2) {
      // v2: a colour per program, to tell programs apart in the calendar and the charts
      await db.execAsync('alter table journeys add column color text;');
    }
    if (version < 3) {
      // v3: exercise style (explosive / pause), load progression, and the extended catalogue
      await db.execAsync(
        "alter table routine_items add column style text not null default 'normal' check (style in ('normal','explosive','pause'));",
      );
      await db.execAsync('alter table exercise_progress add column next_load real;');
      await seedCatalog(db);
    }
    if (version < 4) {
      // v4: session phases, stagnation counter, running log, progress videos
      await db.execAsync(
        "alter table routine_items add column phase text not null default 'strength' check (phase in ('warmup','skill','strength','cooldown'));",
      );
      await db.execAsync('alter table exercise_progress add column stall_sessions integer not null default 0;');
      // the warm-up the program builder already added becomes its own phase
      await db.execAsync(
        "update routine_items set phase = 'warmup' where exercise_id in ('ex.cat-cow','ex.jumping-jack') and sets_max = 1 and routine_id in (select id from routines where source = 'generated');",
      );
      await db.execAsync(`
        create table runs (
          id text primary key,
          run_on text not null,
          kind text not null check (kind in ('easy','intervals','tempo','long','race')),
          distance_km real not null check (distance_km > 0),
          duration_s integer not null check (duration_s > 0),
          rpe real check (rpe between 1 and 10),
          notes text,
          created_at text not null
        );
        create index ix_runs_date on runs (run_on);
        create table exercise_videos (
          id text primary key,
          exercise_id text not null references exercises(id) on delete cascade,
          file_name text not null,
          duration_ms integer,
          note text,
          recorded_at text not null
        );
        create index ix_exercise_videos on exercise_videos (exercise_id, recorded_at);
      `);
    }
    if (version < 5) {
      // v5: session formats, changes made during a session, pain notes, monthly test and body measurements
      await db.execAsync(`
        alter table routines add column format text not null default 'sets' check (format in ('sets','emom','amrap','pyramid'));
        alter table routines add column format_minutes integer check (format_minutes > 0);
        alter table workout_sessions add column pain text;
        alter table workout_sessions add column plan_edits text;
        create table measurements (
          id text primary key,
          measured_on text not null,
          kind text not null,
          value real not null check (value >= 0),
          created_at text not null
        );
        create index ix_measurements on measurements (kind, measured_on);
      `);
      await seedCatalog(db);
    }
    if (version < 6) {
      // v6: run figures from Strava or a watch, and the weather
      await db.execAsync(`
        alter table runs add column elevation_m integer check (elevation_m >= 0);
        alter table runs add column avg_hr integer check (avg_hr between 30 and 250);
        alter table runs add column max_hr integer check (max_hr between 30 and 250);
        alter table runs add column cadence integer check (cadence between 50 and 250);
        alter table runs add column calories integer check (calories >= 0);
        alter table runs add column weather text;
        alter table runs add column temp_c real check (temp_c between -40 and 60);
      `);
    }
    if (version < 7) {
      // v7: the session summary is kept, so it can be reopened later
      await db.execAsync('alter table workout_sessions add column summary text;');
    }
    if (version < 8) {
      // v8: reps go up one set at a time (9/9/9 -> 10/9/9 -> 10/10/9 -> 10/10/10)
      await db.execAsync('alter table exercise_progress add column next_bumped integer not null default 0;');
    }
    if (version < 9) {
      // v9: practice routines (technique, mobility) leave the targets alone; the four routines of block 1
      await db.execAsync('alter table routines add column practice integer not null default 0;');
      await seedCatalog(db);
      await seedBlock1(db);
      // dips now start weighted (+5 kg, 3x8) and leans on parallettes from 15 s: their targets start there,
      // past sessions and records stay as they are
      await db.execAsync(`
        update exercise_progress set next_target = 8, next_bumped = 0, streak_success = 0, streak_fail = 0 where exercise_id = 'ex.dip' and next_target > 8;
        update exercise_progress set next_target = 15, next_bumped = 0, streak_success = 0, streak_fail = 0 where exercise_id = 'ex.planche-lean' and next_target > 15;
      `);
    }
    if (version < 10) {
      // v10: a routine can have another version for the days away from home, same slot in the program;
      // place and fatigue on the session, band on the exercise and on each set
      await db.execAsync(`
        alter table routines add column away_routine_id text references routines(id) on delete set null deferrable initially deferred;
        alter table routines add column catchup_routine_id text references routines(id) on delete set null deferrable initially deferred;
        alter table routine_items add column band text;
        alter table workout_sessions add column place text check (place in ('home','away'));
        alter table workout_sessions add column fatigue integer check (fatigue between 1 and 10);
        alter table set_logs add column band text;
      `);
    }
  });

  await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
}
