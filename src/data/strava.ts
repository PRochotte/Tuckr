// Reads the activities.csv of a Strava data export (Settings > My account > Download your data).
// Pure functions, no app imports, so they can be checked with plain Node (scripts/check-strava.mjs).
import type { NewRun } from './runs';

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const s = text.replace(/^﻿/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(cell);
      if (row.some((x) => x !== '')) rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x !== '')) rows.push(row);
  return rows;
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
  janv: 1, fevr: 2, févr: 2, mars: 3, avr: 4, mai: 5, juin: 6, juil: 7, aout: 8, août: 8, sept: 9, déc: 12,
};

// Strava writes the start in UTC ("Oct 12, 2025, 7:31:12 AM", or "12 oct. 2025, 07:31:12" in French).
// Returns the local date of the run, or null when the text is not a date.
export function stravaLocalDate(text: string): string | null {
  const t = text.trim().toLowerCase();
  let y: number, mo: number | undefined, d: number, h: number, mi: number;
  const en = t.match(/^([a-zé]+)\.? (\d{1,2}), (\d{4}),? (\d{1,2}):(\d{2})(?::\d{2})? ?(am|pm)?$/);
  const fr = t.match(/^(\d{1,2}) ([a-zéû]+)\.? (\d{4}),? (\d{1,2}):(\d{2})(?::\d{2})?$/);
  const iso = t.match(/^(\d{4})-(\d{2})-(\d{2})[ t](\d{2}):(\d{2})/);
  if (en) {
    [y, mo, d, h, mi] = [+en[3], MONTHS[en[1].slice(0, 4)] ?? MONTHS[en[1].slice(0, 3)], +en[2], +en[4] % 12, +en[5]];
    if (en[6] === 'pm') h += 12;
    else if (!en[6]) h = +en[4];
  } else if (fr) [y, mo, d, h, mi] = [+fr[3], MONTHS[fr[2].slice(0, 4)] ?? MONTHS[fr[2].slice(0, 3)], +fr[1], +fr[4], +fr[5]];
  else if (iso) [y, mo, d, h, mi] = [+iso[1], +iso[2], +iso[3], +iso[4], +iso[5]];
  else return null;
  if (!mo) return null;
  const local = new Date(Date.UTC(y, mo - 1, d, h, mi));
  if (Number.isNaN(local.getTime())) return null;
  return `${local.getFullYear()}-${String(local.getMonth() + 1).padStart(2, '0')}-${String(local.getDate()).padStart(2, '0')}`;
}

const num = (v: string | undefined) => {
  if (v == null || v.trim() === '') return null;
  const n = Number(v.includes(',') && !v.includes('.') ? v.replace(',', '.') : v.replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
};

// Runs only (Run, Trail Run, Virtual Run, "Course à pied"…). Unreadable rows are counted, not imported.
export function stravaRuns(text: string): { runs: NewRun[]; skipped: number } {
  const [head, ...rows] = parseCsv(text);
  if (!head) return { runs: [], skipped: 0 };
  // some headers appear twice (Distance in km then in metres): the first one is taken
  const col = (name: string) => head.findIndex((h) => h.trim().toLowerCase() === name);
  const c = {
    date: col('activity date'), type: col('activity type'), name: col('activity name'), elapsed: col('elapsed time'),
    moving: col('moving time'), dist: col('distance'), elev: col('elevation gain'), avgHr: col('average heart rate'),
    maxHr: col('max heart rate'), cal: col('calories'), cad: col('average cadence'),
  };
  if (c.date < 0 || c.type < 0 || c.dist < 0) throw new Error('not-strava');
  const runs: NewRun[] = [];
  let skipped = 0;
  for (const r of rows) {
    if (!/run|course|trail/i.test(r[c.type] ?? '')) continue;
    const date = stravaLocalDate(r[c.date] ?? '');
    let km = num(r[c.dist]);
    if (km != null && km > 500) km /= 1000; // metres
    const secs = num(r[c.moving]) || num(r[c.elapsed]);
    if (!date || !km || km <= 0 || !secs || secs <= 0) {
      skipped++;
      continue;
    }
    const name = (r[c.name] ?? '').trim();
    const cad = num(r[c.cad]);
    const pick = (i: number) => (i >= 0 ? num(r[i]) : null);
    runs.push({
      run_on: date,
      kind: /fraction|interval|vma|split/i.test(name) ? 'intervals' : /tempo|seuil|threshold/i.test(name) ? 'tempo' : /race|course officielle|semi|marathon|trail race/i.test(name) ? 'race' : km >= 15 ? 'long' : 'easy',
      distance_km: Math.round(km * 100) / 100,
      duration_s: Math.round(secs),
      rpe: null,
      notes: name || null,
      elevation_m: pick(c.elev),
      avg_hr: pick(c.avgHr),
      max_hr: pick(c.maxHr),
      // Strava counts one foot: double it to get steps per minute
      cadence: cad ? (cad < 120 ? cad * 2 : cad) : null,
      calories: pick(c.cal),
    });
  }
  return { runs, skipped };
}
