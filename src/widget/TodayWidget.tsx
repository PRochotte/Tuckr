// Android home-screen widget: today's session (or the next one) and the next run. Tapping it opens the app.
import { openDatabaseAsync } from 'expo-sqlite';
import { FlexWidget, registerWidgetTaskHandler, requestWidgetUpdate, TextWidget, type WidgetTaskHandler } from 'react-native-android-widget';

import { upcomingSessions } from '@/data/programs';
import { nextRun } from '@/data/runs';
import { formatDay, localDate } from '@/data/util';
import { DATABASE_NAME } from '@/db/migrate';
import { tokens } from '@/theme/tokens';
import { t } from '@/i18n';

export const WIDGET_NAME = 'Today';
type Lines = { title: string; detail: string; run: string | null };
const c = tokens.light;

async function readLines(): Promise<Lines> {
  try {
    // the widget runs without the app: open the database itself, never migrate it from here
    const db = await openDatabaseAsync(DATABASE_NAME);
    const today = localDate();
    const planned = (await upcomingSessions(db, 7)).filter((s) => s.status === 'planned');
    const todo = planned.filter((s) => s.scheduled_on === today);
    const next = planned.find((s) => s.scheduled_on > today);
    const run = await nextRun(db);
    return {
      title: todo.length ? todo.map((s) => s.routine_name).join(' + ') : t('Jour de repos', 'Rest day'),
      detail: todo.length
        ? todo[0].est_minutes
          ? t(`Environ ${todo[0].est_minutes} min`, `About ${todo[0].est_minutes} min`)
          : t('Prête quand tu l’es', 'Ready when you are')
        : next
          ? t(`Prochaine : ${next.routine_name}, ${formatDay(next.scheduled_on)}`, `Next: ${next.routine_name}, ${formatDay(next.scheduled_on)}`)
          : t('Aucune séance prévue cette semaine', 'No session planned this week'),
      run: run ? `${run.date === today ? t('Course du jour', 'Run today') : formatDay(run.date)} : ${run.title}` : null,
    };
  } catch {
    return { title: t('Séance du jour', 'Today’s session'), detail: t('Ouvre l’app pour voir ta séance', 'Open the app to see your session'), run: null };
  }
}

function TodayWidget({ title, detail, run }: Lines) {
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{ height: 'match_parent', width: 'match_parent', backgroundColor: c.surface, borderRadius: 20, padding: 14, justifyContent: 'center' }}
    >
      <TextWidget text={t('Aujourd’hui', 'Today')} style={{ fontSize: 12, color: c.accent, fontWeight: '700' }} />
      <TextWidget text={title} maxLines={2} truncate="END" style={{ fontSize: 17, color: c.text, fontWeight: '700' }} />
      <TextWidget text={detail} maxLines={2} truncate="END" style={{ fontSize: 13, color: c.textMuted }} />
      {run ? <TextWidget text={run} maxLines={1} truncate="END" style={{ fontSize: 12, color: c.success, marginTop: 4 }} /> : null}
    </FlexWidget>
  );
}

const widgetTaskHandler: WidgetTaskHandler = async ({ widgetAction, renderWidget }) => {
  if (widgetAction === 'WIDGET_DELETED' || widgetAction === 'WIDGET_CLICK') return;
  renderWidget(<TodayWidget {...await readLines()} />);
};
export const registerTask = () => registerWidgetTaskHandler(widgetTaskHandler);

// Called by the app after anything that changes today's plan; does nothing when no widget is placed.
export function refreshWidget() {
  requestWidgetUpdate({ widgetName: WIDGET_NAME, renderWidget: async () => <TodayWidget {...await readLines()} /> }).catch(() => {});
}
