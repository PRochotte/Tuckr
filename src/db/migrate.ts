import type { SQLiteDatabase } from 'expo-sqlite';

import { SCHEMA_V1 } from './schema';
import { seedCatalog } from './seed';

export const DATABASE_NAME = 'training.db';
export const SCHEMA_VERSION = 1;

// Runs once per app start, before any screen reads the database.
export async function migrateDbIfNeeded(db: SQLiteDatabase) {
  await db.execAsync('PRAGMA foreign_keys = ON;');
  if (process.env.EXPO_OS !== 'web') await db.execAsync('PRAGMA journal_mode = WAL;');

  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  if (version >= SCHEMA_VERSION) return;

  if (version === 0) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(SCHEMA_V1);
      await seedCatalog(db);
      const t = new Date().toISOString();
      await db.runAsync(
        'insert into profile (id, timezone, created_at, updated_at) values (1, ?, ?, ?)',
        Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'UTC',
        t,
        t,
      );
    });
    version = 1;
  }
  // Future migrations: if (version === 1) { ...; version = 2; }

  await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
}
