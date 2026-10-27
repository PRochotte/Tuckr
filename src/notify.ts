// Local notifications only: the end of a rest when the phone is locked, and a weekly reminder
// on training days. Nothing leaves the phone. On the web every call is a no-op.
import Constants, { ExecutionEnvironment } from 'expo-constants';
import type * as NotificationsModule from 'expo-notifications';
import type { SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';

import { runKindLabel, getRunSettings, planRun } from '@/data/runs';
import { getSetting } from '@/data/settings';
import { addDays, localDate, weekday } from '@/data/util';
import { t } from '@/i18n';

// Loaded on demand: Expo Go on Android lacks some of its native modules and would crash at import.
// Checked up front: a require failing inside a promise is reported as fatal by Metro before any catch.
const unavailable = Platform.OS === 'web' || (Platform.OS === 'android' && Constants.executionEnvironment === ExecutionEnvironment.StoreClient);
let mod: typeof NotificationsModule | null | undefined;
function notifications() {
  if (mod === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- must stay lazy, see above
      mod = unavailable ? null : (require('expo-notifications') as typeof NotificationsModule);
    } catch {
      mod = null;
    }
  }
  return mod;
}
const REST_CHANNEL = 'rest';
const REMINDER_CHANNEL = 'reminders';

let ready: Promise<boolean> | null = null;

// Asks once for permission and creates the Android channels. Resolves false when refused.
export function setupNotifications(): Promise<boolean> {
  const Notifications = notifications();
  if (!Notifications) return Promise.resolve(false);
  ready ??= (async () => {
    Notifications.setNotificationHandler({
      // the player already speaks and shows the rest end while it is on screen
      handleNotification: async (n) => {
        const rest = n.request.content.data?.kind === 'rest';
        return { shouldShowBanner: !rest, shouldShowList: !rest, shouldPlaySound: !rest, shouldSetBadge: false };
      },
    });
    await Notifications.setNotificationChannelAsync(REST_CHANNEL, {
      name: t('Fin du repos', 'Rest finished'),
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 400, 200, 400],
    });
    await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL, {
      name: t('Rappels de séance', 'Workout reminders'),
      importance: Notifications.AndroidImportance.DEFAULT,
    });
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    const asked = await Notifications.requestPermissionsAsync();
    return asked.granted;
  })().catch(() => false);
  return ready;
}

// ---------- rest timer ----------
export async function scheduleRestEnd(seconds: number, next: string | null): Promise<string | null> {
  const Notifications = notifications();
  if (!Notifications || seconds <= 0 || !(await setupNotifications())) return null;
  return Notifications.scheduleNotificationAsync({
    content: {
      title: t('Repos terminé', 'Rest over'),
      body: next ? t(`C’est reparti : ${next}`, `Back to it: ${next}`) : t('C’est reparti.', 'Back to it.'),
      data: { kind: 'rest' },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds, channelId: REST_CHANNEL },
  }).catch(() => null);
}

export async function cancelNotification(id: string | null) {
  if (id) await notifications()?.cancelScheduledNotificationAsync(id).catch(() => {});
}

// ---------- weekly reminders ----------
export async function reminderSettings(db: SQLiteDatabase) {
  const on = (await getSetting(db, 'reminders_on')) === '1';
  const time = (await getSetting(db, 'reminder_time')) ?? '18:00';
  return { on, time };
}

// Rebuilds the reminders from the active programs and the running days. Called at start-up and
// whenever reminders, programs or running days change.
export async function syncReminders(db: SQLiteDatabase) {
  const Notifications = notifications();
  if (!Notifications) return;
  const scheduled = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
  for (const n of scheduled) if (n.content.data?.kind === 'reminder') await cancelNotification(n.identifier);
  const { on, time } = await reminderSettings(db);
  if (!on || !(await setupNotifications())) return;
  const [hour, minute] = time.split(':').map(Number);

  const slots = await db.getAllAsync<{ day_key: number; name: string }>(
    `select distinct s.day_key, r.name from journey_slots s join journeys j on j.id = s.journey_id join routines r on r.id = s.routine_id
     where j.status = 'active' and j.schedule_kind = 'weekdays' order by s.day_key, s.position`,
  );
  const runs = await getRunSettings(db);
  const today = localDate();
  for (let wd = 1; wd <= 7; wd++) {
    const parts = slots.filter((s) => s.day_key === wd).map((s) => s.name);
    if (runs.days.includes(wd)) {
      // the exact run changes week to week: name the kind planned for the coming occurrence
      const date = Array.from({ length: 7 }, (_, i) => addDays(today, i)).find((d) => weekday(d) === wd)!;
      const plan = await planRun(db, date, runs);
      parts.push(plan ? plan.title : runKindLabel('easy'));
    }
    if (!parts.length) continue;
    await Notifications.scheduleNotificationAsync({
      content: { title: t('Entraînement du jour', 'Today’s training'), body: parts.join(' · '), data: { kind: 'reminder' } },
      // expo weekday: 1 = Sunday … 7 = Saturday; ours: 1 = Monday … 7 = Sunday
      trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: (wd % 7) + 1, hour, minute, channelId: REMINDER_CHANNEL },
    }).catch(() => {});
  }
}
