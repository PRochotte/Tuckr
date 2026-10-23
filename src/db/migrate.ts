import type { SQLiteDatabase } from 'expo-sqlite';

import { SCHEMA_LATEST } from './schema';
import { seedCatalog } from './seed';

export const DATABASE_NAME = 'training.db';
export const SCHEMA_VERSION = 3;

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
  });

  await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
}
