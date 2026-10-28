// Training history as a printable PDF: a contents list, then every finished session with its
// exercises by phase, each set, the records beaten and the notes.
import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import type { SQLiteDatabase } from 'expo-sqlite';

import { phaseLabel } from './routines';
import type { Phase } from './types';
import { localDate } from './util';
import { painLabel, type PainArea } from './workouts';
import { locale, t as tr } from '@/i18n';

type SessionRow = { id: string; routine_name: string; started_at: string; ended_at: string | null; notes: string | null; pain: string | null };
type SetRow = {
  session_id: string; exercise_id: string; name: string; phase: Phase; unit: 'reps' | 'seconds';
  value: number; load_kg: number | null; resistance: string | null; rpe: number | null; pr: number;
};

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const day = (iso: string) => new Date(iso).toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const shortDay = (iso: string) => new Date(iso).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' });
const PHASES: Phase[] = ['warmup', 'skill', 'strength', 'cooldown'];

function setText(s: SetRow) {
  const v = s.unit === 'seconds' ? `${s.value} s` : `${s.value} ${tr('rép.', 'reps')}`;
  const load = !s.load_kg
    ? ''
    : s.resistance === 'counterweight'
      ? tr(` · aide ${s.load_kg} kg`, ` · assist ${s.load_kg} kg`)
      : ` · +${s.load_kg} kg`;
  return `${v}${load}${s.rpe ? ` · RPE ${s.rpe}` : ''}${s.pr ? ` <b class="pr">${tr('record', 'record')}</b>` : ''}`;
}

export async function buildHistoryHtml(db: SQLiteDatabase): Promise<{ html: string; sessions: number }> {
  const sessions = await db.getAllAsync<SessionRow>(
    "select id, routine_name, started_at, ended_at, notes, pain from workout_sessions where status = 'finished' order by started_at desc",
  );
  const sets = await db.getAllAsync<SetRow>(
    `select s.workout_session_id as session_id, s.exercise_id, e.name, coalesce(ri.phase, 'strength') as phase, s.unit, s.value, s.load_kg,
       ri.resistance, s.rpe, exists(select 1 from personal_records p where p.set_log_id = s.id) as pr
     from set_logs s join exercises e on e.id = s.exercise_id left join routine_items ri on ri.id = s.routine_item_id
     join workout_sessions w on w.id = s.workout_session_id where w.status = 'finished'
     order by s.logged_at`,
  );
  const bySession = new Map<string, SetRow[]>();
  for (const s of sets) bySession.set(s.session_id, [...(bySession.get(s.session_id) ?? []), s]);

  const body = sessions.map((w, i) => {
    const rows = bySession.get(w.id) ?? [];
    // exercises in the order they were first done, sets in order
    const exercises = new Map<string, SetRow[]>();
    for (const s of rows) exercises.set(s.exercise_id, [...(exercises.get(s.exercise_id) ?? []), s]);
    const minutes = w.ended_at ? Math.max(1, Math.round((Date.parse(w.ended_at) - Date.parse(w.started_at)) / 60000)) : null;
    const prs = rows.filter((s) => s.pr).length;
    let n = 0;
    const phases = PHASES.map((p) => {
      const list = [...exercises.values()].filter((x) => x[0].phase === p);
      if (!list.length) return '';
      return `<h3>${esc(phaseLabel(p))}</h3>${list
        .map((x) => {
          n++;
          return `<div class="ex"><div class="exh"><b>${String(n).padStart(2, '0')} ${esc(x[0].name)}</b><span>${x.length} ${x.length > 1 ? tr('séries', 'sets') : tr('série', 'set')}</span></div>${x
            .map((s) => `<div class="set">${setText(s)}</div>`)
            .join('')}</div>`;
        })
        .join('')}`;
    }).join('');
    const pain = w.pain ? w.pain.split(',').map((a) => painLabel(a as PainArea)).join(', ') : '';
    return `<section id="s${i}"><div class="head"><h2>${esc(w.routine_name)}</h2><span>${esc(day(w.started_at))}</span></div>
      <p class="meta">${[minutes ? `${minutes} min` : '', `${exercises.size} ${tr('exercices', 'exercises')}`, prs ? `${prs} ${prs > 1 ? tr('records', 'records') : tr('record', 'record')}` : ''].filter(Boolean).join(' · ')}</p>
      ${phases || `<p class="meta">${tr('Aucune série enregistrée.', 'No set logged.')}</p>`}
      ${w.notes ? `<p class="notes"><b>${tr('Notes', 'Notes')} :</b> ${esc(w.notes)}</p>` : ''}
      ${pain ? `<p class="notes"><b>${tr('Douleurs', 'Pain')} :</b> ${esc(pain)}</p>` : ''}</section>`;
  });

  const toc = sessions.map((w, i) => `<li><a href="#s${i}">${esc(w.routine_name)}</a><span>${esc(shortDay(w.started_at))}</span></li>`).join('');
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
    @page { margin: 16mm 14mm; }
    body { font-family: Helvetica, Arial, sans-serif; color: #1C1A17; font-size: 11pt; }
    h1 { font-size: 20pt; margin: 0 0 4pt; } h2 { font-size: 15pt; margin: 0; }
    h3 { font-size: 10pt; text-transform: uppercase; letter-spacing: .5pt; color: #174AA6; margin: 12pt 0 4pt; }
    a { color: inherit; text-decoration: none; }
    .sub, .meta, .head span, .exh span, li span { color: #5F5951; }
    ol { padding-left: 18pt; } li { display: flex; justify-content: space-between; border-bottom: 1px solid #E4E0DA; padding: 3pt 0; }
    section { page-break-before: always; } .head { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 2px solid #1C1A17; padding-bottom: 4pt; }
    .ex { page-break-inside: avoid; border-bottom: 1px solid #E4E0DA; padding: 5pt 0; } .exh { display: flex; justify-content: space-between; }
    .set { padding-left: 22pt; } .pr { color: #1D7542; } .notes { background: #EDEAE5; padding: 6pt; border-radius: 4pt; }
  </style></head><body>
    <h1>${tr('Historique des séances', 'Workout history')}</h1>
    <p class="sub">${sessions.length} ${tr('séances', 'sessions')} · ${tr('exporté le', 'exported on')} ${esc(day(new Date().toISOString()))}</p>
    <h3>${tr('Sommaire', 'Contents')}</h3><ol>${toc}</ol>
    ${body.join('')}
  </body></html>`;
  return { html, sessions: sessions.length };
}

export async function exportHistoryPdf(db: SQLiteDatabase) {
  const { html, sessions } = await buildHistoryHtml(db);
  if (!sessions) throw new Error(tr('Aucune séance terminée à exporter.', 'No finished session to export.'));
  if (process.env.EXPO_OS === 'web') {
    // expo-print on the web only prints the current page: open the report and let the browser save it as PDF
    const w = window.open('', '_blank');
    if (!w) throw new Error(tr('Autorise les fenêtres pop-up pour exporter.', 'Allow pop-ups to export.'));
    w.document.write(html);
    w.document.close();
    w.print();
    return;
  }
  const { uri } = await Print.printToFileAsync({ html, width: 595, height: 842 }); // A4
  const file = new File(Paths.cache, `entrainement-historique-${localDate()}.pdf`);
  if (file.exists) file.delete();
  await new File(uri).move(file);
  await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: tr('Enregistrer l’historique', 'Save the history') });
}
