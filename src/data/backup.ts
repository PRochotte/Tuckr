// Export / import of everything the user created. The catalog is not exported: it ships with the app.
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { SQLiteDatabase } from 'expo-sqlite';

import { SCHEMA_VERSION } from '@/db/migrate';
import { getSetting, setSetting } from './settings';
import { daysBetween, localDate, nowIso, uuid } from './util';
import { deleteAllVideoFiles } from './videos';
import { t as tr } from '@/i18n';

// Insert order respects foreign keys; deletes run in reverse.
const USER_TABLES = [
  'profile',
  'settings',
  'locations',
  'location_equipment',
  'band_sets',
  'routines',
  'routine_items',
  'journeys',
  'journey_slots',
  'planned_sessions',
  'workout_sessions',
  'set_logs',
  'exercise_progress',
  'personal_records',
  'xp_events',
  'quality_snapshots',
  'muscle_load',
  'user_objectives',
  'assessments',
  'user_tracks',
  'tier_unlocks',
  'coach_messages',
  'runs',
  'measurements',
  'backup_log',
] as const;

export const BACKUP_APP_ID = 'local-training-app';

export type BackupFile = {
  app: typeof BACKUP_APP_ID;
  schema_version: number;
  exported_at: string;
  custom_exercises: Record<string, unknown>[];
  tables: Record<string, Record<string, unknown>[]>;
};

export async function buildBackup(db: SQLiteDatabase): Promise<BackupFile> {
  const tables: BackupFile['tables'] = {};
  for (const t of USER_TABLES) tables[t] = await db.getAllAsync<Record<string, unknown>>(`select * from ${t}`);
  const custom_exercises = await db.getAllAsync<Record<string, unknown>>('select * from exercises where is_custom = 1');
  return { app: BACKUP_APP_ID, schema_version: SCHEMA_VERSION, exported_at: nowIso(), custom_exercises, tables };
}

async function deliver(name: string, content: string, mime: string) {
  if (process.env.EXPO_OS === 'web') {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
    return;
  }
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  await file.write(content);
  await Sharing.shareAsync(file.uri, { mimeType: mime, dialogTitle: tr('Enregistrer la sauvegarde', 'Save the backup') });
}

export async function exportJson(db: SQLiteDatabase) {
  const data = await buildBackup(db);
  const name = `tuckr-backup-${localDate()}.json`;
  await deliver(name, JSON.stringify(data, null, 1), 'application/json');
  await db.runAsync("insert into backup_log (id, kind, file_name, schema_version, created_at) values (?, 'export_json', ?, ?, ?)", uuid(), name, SCHEMA_VERSION, nowIso());
  return name;
}

const csvCell = (v: unknown) => {
  const s = v == null ? '' : String(v);
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export async function exportCsv(db: SQLiteDatabase) {
  const rows = await db.getAllAsync<Record<string, unknown>>(
    `select w.started_at as date, w.routine_name as seance, case w.place when 'home' then 'maison' when 'away' then 'copine' end as lieu, e.name as exercice, s.set_no as serie, s.value as valeur,
       s.unit as unite, s.target as objectif, s.load_kg as charge_kg, s.band as elastique, s.rpe,
       w.fatigue, w.pain as douleur
     from set_logs s join workout_sessions w on w.id = s.workout_session_id join exercises e on e.id = s.exercise_id
     where w.status = 'finished' order by w.started_at, s.logged_at`,
  );
  const header = ['date', 'seance', 'lieu', 'exercice', 'serie', 'valeur', 'unite', 'objectif', 'charge_kg', 'elastique', 'rpe', 'fatigue', 'douleur'];
  const body = [header.join(','), ...rows.map((r) => header.map((h) => csvCell(r[h])).join(','))].join('\n');
  const name = `tuckr-history-${localDate()}.csv`;
  await deliver(name, body, 'text/csv');
  await db.runAsync("insert into backup_log (id, kind, file_name, schema_version, created_at) values (?, 'export_csv', ?, ?, ?)", uuid(), name, SCHEMA_VERSION, nowIso());
  return name;
}

export function validateBackup(raw: unknown): BackupFile {
  const b = raw as BackupFile;
  if (!b || b.app !== BACKUP_APP_ID || typeof b.tables !== 'object') throw new Error(tr('Ce fichier n’est pas une sauvegarde de cette application.', 'This file is not a backup from this app.'));
  if (b.schema_version > SCHEMA_VERSION) throw new Error(tr('Cette sauvegarde vient d’une version plus récente de l’application. Mets l’application à jour puis réessaie.', 'This backup comes from a newer version of the app. Update the app and try again.'));
  return b;
}

export async function pickBackupFile(): Promise<BackupFile | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', '*/*'], copyToCacheDirectory: true });
  if (res.canceled || !res.assets?.length) return null;
  const asset = res.assets[0];
  const text = process.env.EXPO_OS === 'web' && asset.file ? await asset.file.text() : await new File(asset.uri).text();
  return validateBackup(JSON.parse(text));
}

// Replace mode: wipes the user's data and loads the backup. Catalog rows are untouched.
export async function restoreBackup(db: SQLiteDatabase, b: BackupFile) {
  await db.withTransactionAsync(async () => {
    for (const t of [...USER_TABLES].reverse()) await db.runAsync(`delete from ${t}`);
    await db.runAsync('delete from exercises where is_custom = 1');
    for (const row of b.custom_exercises ?? []) await insertRow(db, 'exercises', row);
    for (const t of USER_TABLES) for (const row of b.tables[t] ?? []) await insertRow(db, t, row);
    if (!(b.tables.profile ?? []).length) {
      const t = nowIso();
      await db.runAsync('insert into profile (id, created_at, updated_at) values (1, ?, ?)', t, t);
    }
    await db.runAsync("insert into backup_log (id, kind, file_name, schema_version, created_at) values (?, 'import_json', ?, ?, ?)", uuid(), b.exported_at, b.schema_version, nowIso());
  });
}

// Factory reset: every user row goes, the catalog stays. Language and theme are device preferences and survive.
const KEPT_SETTINGS = ['lang', 'exercise_lang', 'catalog_text', 'theme_mode', 'theme_accent'];

export async function resetAll(db: SQLiteDatabase) {
  await db.withTransactionAsync(async () => {
    for (const t of [...USER_TABLES].reverse()) {
      if (t === 'settings') await db.runAsync(`delete from settings where key not in (${KEPT_SETTINGS.map(() => '?').join(', ')})`, ...KEPT_SETTINGS);
      else await db.runAsync(`delete from ${t}`);
    }
    await db.runAsync('delete from exercise_videos');
    await db.runAsync('delete from exercises where is_custom = 1');
    const t = nowIso();
    await db.runAsync('insert into profile (id, created_at, updated_at) values (1, ?, ?)', t, t);
  });
  deleteAllVideoFiles();
}

// ---------- automatic backup ----------
// Once a week at start-up, a JSON backup goes to the folder the user picked (for instance one synced
// with Google Drive), or to the app's own folder when none is picked. The 4 latest are kept.
const AUTO_PREFIX = 'entrainement-auto-';
const AUTO_KEEP = 4;

export const autoBackupSupported = process.env.EXPO_OS !== 'web';

export async function pickBackupFolder(db: SQLiteDatabase): Promise<string | null> {
  const dir = await Directory.pickDirectoryAsync();
  if (!dir?.uri) return null;
  await setSetting(db, 'auto_backup_dir', dir.uri);
  return dir.uri;
}

export async function backupFolderName(db: SQLiteDatabase) {
  const uri = await getSetting(db, 'auto_backup_dir');
  if (!uri) return null;
  // content://…/tree/primary%3ADocuments%2FSauvegardes → Documents/Sauvegardes
  const tail = decodeURIComponent(uri.split('/tree/').pop() ?? uri);
  return tail.replace(/^primary:/, '');
}

export async function autoBackup(db: SQLiteDatabase, force = false): Promise<string | null> {
  if (!autoBackupSupported) return null;
  if ((await getSetting(db, 'auto_backup_on')) === '0' && !force) return null;
  const last = await db.getFirstAsync<{ created_at: string }>(
    "select created_at from backup_log where kind in ('export_json','auto_backup') order by created_at desc limit 1",
  );
  if (!force && last && daysBetween(last.created_at.slice(0, 10), localDate()) < 7) return null;
  // nothing worth saving yet
  const any = await db.getFirstAsync("select 1 from workout_sessions where status = 'finished' union select 1 from runs limit 1");
  if (!any && !force) return null;

  const name = `${AUTO_PREFIX}${localDate()}.json`;
  const content = JSON.stringify(await buildBackup(db));
  const picked = await getSetting(db, 'auto_backup_dir');
  let dir: Directory;
  try {
    dir = picked ? new Directory(picked) : new Directory(Paths.document, 'backups');
    if (!picked && !dir.exists) dir.create({ intermediates: true, idempotent: true });
    const old = dir.list().filter((f): f is File => f instanceof File && (f.name ?? '').startsWith(AUTO_PREFIX));
    old.filter((f) => f.name === name).forEach((f) => f.delete());
    const file = picked ? dir.createFile(name, 'application/json') : new File(dir, name);
    if (!picked) file.create();
    await file.write(content);
    const keep = old
      .filter((f) => f.name !== name)
      .sort((a, b) => ((a.name ?? '') < (b.name ?? '') ? 1 : -1))
      .slice(AUTO_KEEP - 1);
    keep.forEach((f) => f.delete());
  } catch (e) {
    // the picked folder may have been removed or its permission revoked
    await setSetting(db, 'auto_backup_error', `${localDate()} ${(e as Error).message}`);
    return null;
  }
  await setSetting(db, 'auto_backup_error', '');
  await db.runAsync("insert into backup_log (id, kind, file_name, schema_version, created_at) values (?, 'auto_backup', ?, ?, ?)", uuid(), name, SCHEMA_VERSION, nowIso());
  return name;
}

async function insertRow(db: SQLiteDatabase, table: string, row: Record<string, unknown>) {
  const cols = Object.keys(row).filter((c) => /^[a-z_]+$/.test(c));
  if (!cols.length) return;
  await db.runAsync(
    `insert or replace into ${table} (${cols.join(', ')}) values (${cols.map(() => '?').join(', ')})`,
    ...cols.map((c) => row[c] as string | number | null),
  );
}

export async function lastExport(db: SQLiteDatabase) {
  return db.getFirstAsync<{ file_name: string; created_at: string }>(
    "select file_name, created_at from backup_log where kind in ('export_json','auto_backup') order by created_at desc limit 1",
  );
}
