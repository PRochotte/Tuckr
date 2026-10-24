// Progress videos: the files stay in the app's private folder on the phone, the database keeps one row
// per video. They are not part of the JSON backup (too big), and a full reset deletes them.
import { Directory, File, Paths } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';

import { nowIso, uuid } from './util';

export type Video = { id: string; exercise_id: string; file_name: string; duration_ms: number | null; note: string | null; recorded_at: string; uri: string };

export const videosSupported = Platform.OS !== 'web';

function folder() {
  const dir = new Directory(Paths.document, 'videos');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

export async function addVideo(db: SQLiteDatabase, exerciseId: string, sourceUri: string, durationMs: number | null) {
  const ext = /\.(\w{2,4})(\?|$)/.exec(sourceUri)?.[1]?.toLowerCase() ?? 'mp4';
  const name = `${uuid()}.${ext}`;
  // copy out of the picker's cache, which the system may clear
  await new File(sourceUri).copy(new File(folder(), name));
  await db.runAsync(
    'insert into exercise_videos (id, exercise_id, file_name, duration_ms, recorded_at) values (?, ?, ?, ?, ?)',
    uuid(), exerciseId, name, durationMs, nowIso(),
  );
}

export async function listVideos(db: SQLiteDatabase, exerciseId: string): Promise<Video[]> {
  if (!videosSupported) return [];
  const rows = await db.getAllAsync<Omit<Video, 'uri'>>('select * from exercise_videos where exercise_id = ? order by recorded_at', exerciseId);
  const dir = folder();
  return rows.map((r) => ({ ...r, uri: new File(dir, r.file_name).uri }));
}

export async function deleteVideo(db: SQLiteDatabase, v: Pick<Video, 'id' | 'file_name'>) {
  const f = new File(folder(), v.file_name);
  if (f.exists) f.delete();
  await db.runAsync('delete from exercise_videos where id = ?', v.id);
}

// Full reset: every video file goes with the rows.
export function deleteAllVideoFiles() {
  if (!videosSupported) return;
  const dir = new Directory(Paths.document, 'videos');
  if (dir.exists) dir.delete();
}
