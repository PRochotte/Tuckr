import { router } from 'expo-router';
import { Plus, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Platform, View } from 'react-native';

import { useDb, useLoad } from '@/data/hooks';
import { deleteRun, formatDuration, importStravaFile, formatPace, getRunSettings, listRuns, nextRun, pace, runExtras, runKindLabel, saveRunSettings, weeklyRunKm } from '@/data/runs';
import { formatDay, localDate, weekdayLong } from '@/data/util';
import { space, useTheme } from '@/theme/theme';
import { StatTile } from '@/ui/charts';
import { Button, Card, Chip, EmptyState, IconButton, NumberField, Row, Screen, SectionTitle, Text } from '@/ui/primitives';
import { t } from '@/i18n';
import { syncReminders } from '@/notify';

function confirm(title: string, body: string, ok: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${body}`));
  return new Promise((resolve) =>
    Alert.alert(title, body, [
      { text: t('Annuler', 'Cancel'), style: 'cancel', onPress: () => resolve(false) },
      { text: ok, style: 'destructive', onPress: () => resolve(true) },
    ]),
  );
}

export default function Running() {
  const db = useDb();
  const { colors } = useTheme();
  const [imported, setImported] = useState<{ ok: boolean; text: string } | null>(null);
  const [importing, setImporting] = useState(false);
  const { data, reload } = useLoad(async (d) => ({
    next: await nextRun(d),
    settings: await getRunSettings(d),
    runs: await listRuns(d, 30),
    weeks: await weeklyRunKm(d, 4),
  }));
  if (!data) return <Screen>{null}</Screen>;
  const { next, settings, runs, weeks } = data;
  const thisWeek = weeks[weeks.length - 1]?.km ?? 0;
  const month = Math.round(weeks.reduce((s, w) => s + w.km, 0) * 10) / 10;

  async function saveSettings(patch: Partial<typeof settings>) {
    await saveRunSettings(db, { ...settings, ...patch });
    await syncReminders(db);
    reload();
  }

  return (
    <Screen edges={['bottom']}>
      {next ? (
        <Card tone="accent">
          <Text variant="sm" color="accentStrong">
            {next.date === localDate() ? t('Aujourd’hui', 'Today') : formatDay(next.date)}
          </Text>
          <Text variant="xl">{next.title}</Text>
          <Text color="textMuted">{next.detail}</Text>
          <Button
            label={t('Enregistrer cette course', 'Log this run')}
            icon={<Plus color={colors.onAccent} size={18} />}
            onPress={() => router.push({ pathname: '/run/new', params: { kind: next.kind, km: next.distance_km ? String(next.distance_km) : '', date: next.date <= localDate() ? next.date : localDate() } })}
          />
        </Card>
      ) : (
        <Card>
          <Text color="textMuted">{t('Choisis tes jours de course ci-dessous pour recevoir un programme.', 'Pick your running days below to get a plan.')}</Text>
        </Card>
      )}
      <Button label={t('Enregistrer une autre course', 'Log another run')} variant="secondary" onPress={() => router.push('/run/new')} />
      <Card>
        <Text weight="600">{t('Importer depuis Strava', 'Import from Strava')}</Text>
        <Text variant="sm" color="textMuted">
          {t(
            'Sur strava.com : Paramètres, Mon compte, Télécharger ou supprimer votre compte, puis « Demander votre archive ». Dans le zip reçu par e-mail, choisis le fichier activities.csv. Seules les courses sont ajoutées, sans doublons.',
            'On strava.com: Settings, My Account, Download or Delete Your Account, then “Request your archive”. In the zip you get by email, pick the activities.csv file. Only runs are added, without duplicates.',
          )}
        </Text>
        <Button
          label={t('Choisir activities.csv', 'Pick activities.csv')}
          variant="secondary"
          loading={importing}
          onPress={async () => {
            setImporting(true);
            setImported(null);
            try {
              const r = await importStravaFile(db);
              if (r) {
                setImported({
                  ok: true,
                  text: t(
                    `${r.added} course(s) ajoutée(s)${r.duplicates ? `, ${r.duplicates} déjà présente(s)` : ''}${r.skipped ? `, ${r.skipped} illisible(s)` : ''}.`,
                    `${r.added} run(s) added${r.duplicates ? `, ${r.duplicates} already there` : ''}${r.skipped ? `, ${r.skipped} unreadable` : ''}.`,
                  ),
                });
                await syncReminders(db);
                reload();
              }
            } catch (e) {
              setImported({ ok: false, text: (e as Error).message });
            } finally {
              setImporting(false);
            }
          }}
        />
        {imported ? (
          <Text variant="sm" color={imported.ok ? 'success' : 'danger'} live>
            {imported.text}
          </Text>
        ) : null}
      </Card>

      <Row wrap gap={2}>
        <StatTile label={t('Cette semaine', 'This week')} value={`${thisWeek} km`} />
        <StatTile label={t('4 dernières semaines', 'Last 4 weeks')} value={`${month} km`} />
      </Row>

      <SectionTitle>{t('Mon programme', 'My plan')}</SectionTitle>
      <Card>
        <Text variant="sm" color="textMuted">
          {t(
            'Le dernier jour de la semaine est la sortie longue (+10 % par semaine, une semaine sur quatre plus courte). L’autre alterne fractionné et tempo, un peu plus long à chaque fois.',
            'The last day of the week is the long run (+10% a week, one week in four shorter). The other alternates intervals and tempo, a bit longer each time.',
          )}
        </Text>
        <Row wrap>
          {weekdayLong().map((name, i) => {
            const d = i + 1;
            const on = settings.days.includes(d);
            return (
              <Chip
                key={d}
                label={name}
                selected={on}
                onPress={() => saveSettings({ days: on ? settings.days.filter((x) => x !== d) : [...settings.days, d] })}
              />
            );
          })}
        </Row>
        <NumberField
          label={t('Première sortie longue', 'First long run')}
          hint={t('Sert seulement tant qu’aucune sortie longue n’est enregistrée.', 'Only used until a long run is logged.')}
          value={settings.longStartKm}
          onChange={(v) => saveSettings({ longStartKm: v })}
          min={1}
          max={42}
          step={0.5}
          unit="km"
        />
      </Card>

      <SectionTitle>{t('Historique', 'History')}</SectionTitle>
      {!runs.length ? <EmptyState title={t('Aucune course', 'No run yet')} body={t('Enregistre ta première sortie pour voir tes progrès.', 'Log your first run to see your progress.')} /> : null}
      {runs.map((r) => (
        <Card key={r.id}>
          <Row style={{ alignItems: 'flex-start' }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="sm" color="textMuted">
                {formatDay(r.run_on)} · {runKindLabel(r.kind)}
              </Text>
              <Text weight="700">
                {r.distance_km} km · {formatDuration(r.duration_s)}
              </Text>
              <Text variant="sm" color="textMuted">
                {formatPace(pace(r))}
                {r.rpe ? ` · RPE ${r.rpe}` : ''}
                {r.notes ? ` · ${r.notes}` : ''}
              </Text>
              {runExtras(r) ? (
                <Text variant="sm" color="textMuted">
                  {runExtras(r)}
                </Text>
              ) : null}
            </View>
            <IconButton
              label={t('Supprimer cette course', 'Delete this run')}
              icon={<Trash2 color={colors.textMuted} size={18} />}
              onPress={async () => {
                if (!(await confirm(t('Supprimer cette course ?', 'Delete this run?'), `${formatDay(r.run_on)} · ${r.distance_km} km`, t('Supprimer', 'Delete')))) return;
                await deleteRun(db, r.id);
                reload();
              }}
            />
          </Row>
        </Card>
      ))}
      <View style={{ height: space[4] }} />
    </Screen>
  );
}
