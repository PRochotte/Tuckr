import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Pause, Pencil, Play, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Platform, View } from 'react-native';

import { deleteProgram, getProgram, setProgramStatus } from '@/data/builder';
import { useDb, useLoad } from '@/data/hooks';
import { getRoutineWithItems } from '@/data/programs';
import { itemSummary } from '@/data/routines';
import { formatDay, localDate, weekdayLong } from '@/data/util';
import { startWorkout } from '@/data/workouts';
import { radius, space, useTheme } from '@/theme/theme';
import { Button, Card, programColor, Row, Screen, SectionTitle, Text } from '@/ui/primitives';
import { t } from '@/i18n';

function confirm(title: string, body: string, ok: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${body}`));
  return new Promise((resolve) =>
    Alert.alert(title, body, [
      { text: t('Annuler', 'Cancel'), style: 'cancel', onPress: () => resolve(false) },
      { text: ok, style: 'destructive', onPress: () => resolve(true) },
    ]),
  );
}

const STATUS = (s: string) =>
  ({ active: t('Actif', 'Active'), paused: t('En pause', 'Paused'), draft: t('Brouillon', 'Draft'), done: t('Terminé', 'Finished'), archived: t('Archivé', 'Archived') })[s] ?? s;

export default function ProgramDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDb();
  const { colors, scheme } = useTheme();
  const [error, setError] = useState<string | null>(null);
  const { data, reload } = useLoad(
    async (d) => {
      const { journey, slots } = await getProgram(d, id);
      const routineIds = [...new Set(slots.map((s) => s.routine_id))];
      // each routine of the week, followed by its versions for the days away from home
      const routines: (Awaited<ReturnType<typeof getRoutineWithItems>> & { version?: string })[] = [];
      for (const rid of routineIds) {
        const home = await getRoutineWithItems(d, rid);
        routines.push(home);
        const { away_routine_id: away, catchup_routine_id: catchup, name } = home.routine ?? {};
        if (away) routines.push({ ...(await getRoutineWithItems(d, away)), version: t(`Chez ma copine, à la place de « ${name} »`, `At my girlfriend’s, instead of “${name}”`) });
        if (catchup) routines.push({ ...(await getRoutineWithItems(d, catchup)), version: t(`Chez moi, à la place de « ${name} », si la séance d’avant était chez ma copine`, `At home, instead of “${name}”, when the session before was at my girlfriend’s`) });
      }
      const upcoming = await d.getAllAsync<{ id: string; scheduled_on: string; routine_id: string }>(
        "select id, scheduled_on, routine_id from planned_sessions where journey_id = ? and scheduled_on >= ? and status = 'planned' order by scheduled_on limit 6",
        id,
        localDate(),
      );
      const done = await d.getFirstAsync<{ n: number }>("select count(*) as n from planned_sessions where journey_id = ? and status = 'done'", id);
      return { journey, slots, routines, upcoming, done: done?.n ?? 0 };
    },
    [id],
  );
  if (!data?.journey) return <Screen>{null}</Screen>;
  const j = data.journey;
  const color = programColor(j.color, scheme);
  const routineName = (rid: string) => data.routines.find((r) => r.routine?.id === rid)?.routine?.name ?? '';

  async function status(s: 'active' | 'paused') {
    try {
      await setProgramStatus(db, id, s);
      setError(null);
      reload();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: j.name }} />
      <Card>
        <Row style={{ alignItems: 'stretch' }}>
          <View style={{ width: 6, borderRadius: radius.pill, backgroundColor: color }} />
          <View style={{ flex: 1, gap: space[1] }}>
            <Text variant="xs" color={j.status === 'active' ? 'accentStrong' : 'textMuted'}>
              {STATUS(j.status)}
              {j.start_date && j.status === 'active' ? ` · ${t('depuis le', 'since')} ${formatDay(j.start_date)}` : ''}
            </Text>
            <Text variant="xl">{j.name}</Text>
            {j.description ? <Text color="textMuted">{j.description}</Text> : null}
            <Text variant="sm" color="textMuted">
              {j.duration_weeks ? t(`${j.duration_weeks} semaines`, `${j.duration_weeks} weeks`) : t('Sans fin', 'Open-ended')} ·{' '}
              {j.deload_every_weeks ? t(`décharge toutes les ${j.deload_every_weeks} semaines`, `deload every ${j.deload_every_weeks} weeks`) : t('pas de décharge', 'no deload')} ·{' '}
              {t(`${data.done} séance${data.done > 1 ? 's' : ''} faite${data.done > 1 ? 's' : ''}`, `${data.done} session${data.done > 1 ? 's' : ''} done`)}
            </Text>
          </View>
        </Row>
        <Row wrap>
          {j.status === 'active' ? (
            <Button label={t('Mettre en pause', 'Pause')} size="sm" variant="secondary" icon={<Pause color={colors.text} size={16} />} onPress={() => status('paused')} />
          ) : (
            <Button label={t('Activer', 'Activate')} size="sm" icon={<Play color={colors.onAccent} size={16} />} onPress={() => status('active')} />
          )}
          <Button label={t('Modifier', 'Edit')} size="sm" variant="secondary" icon={<Pencil color={colors.text} size={16} />} onPress={() => router.push(`/program/edit/${id}`)} />
        </Row>
        {error ? (
          <Text variant="sm" color="danger" live>
            {error}
          </Text>
        ) : null}
      </Card>

      <SectionTitle>{t('Semaine type', 'Typical week')}</SectionTitle>
      <Card>
        {[1, 2, 3, 4, 5, 6, 7].map((d) => {
          const names = data.slots.filter((s) => s.day_key === d).map((s) => s.routine_name);
          return (
            <Row key={d} style={{ justifyContent: 'space-between', paddingVertical: 2 }}>
              <Text weight={names.length ? '600' : '400'} color={names.length ? 'text' : 'textMuted'}>
                {weekdayLong()[d - 1]}
              </Text>
              <Text color={names.length ? 'text' : 'textMuted'} numberOfLines={1} style={{ flex: 1, textAlign: 'right', marginLeft: space[3] }}>
                {names.length ? names.join(' + ') : t('Repos', 'Rest')}
              </Text>
            </Row>
          );
        })}
      </Card>

      <SectionTitle>{t('Routines', 'Routines')}</SectionTitle>
      {data.routines.map(({ routine, items, version }) =>
        routine ? (
          <Card key={routine.id}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text variant="lg" style={{ flex: 1 }}>
                {routine.name}
              </Text>
              {routine.est_minutes ? (
                <Text variant="sm" color="textMuted">
                  ~{routine.est_minutes} min
                </Text>
              ) : null}
            </Row>
            {version ? (
              <Text variant="sm" color="accentStrong">
                {version}
              </Text>
            ) : null}
            {items.map((it) => (
              <View key={it.id}>
                <Text numberOfLines={1}>{it.exercise_name}</Text>
                <Text variant="xs" color="textMuted">
                  {itemSummary(it)}
                </Text>
              </View>
            ))}
            {!items.length ? <Text color="textMuted">{t('Routine vide : ajoute des exercices.', 'Empty routine: add exercises.')}</Text> : null}
            <Row wrap>
              <Button label={t('Modifier', 'Edit')} size="sm" variant="secondary" icon={<Pencil color={colors.text} size={16} />} onPress={() => router.push(`/routine/${routine.id}`)} />
              {items.length ? (
                <Button
                  label={t('Faire cette routine', 'Do this routine')}
                  size="sm"
                  variant="secondary"
                  icon={<Play color={colors.text} size={16} />}
                  onPress={async () => router.push(`/workout/${await startWorkout(db, { routineId: routine.id })}`)}
                />
              ) : null}
            </Row>
          </Card>
        ) : null,
      )}
      {!data.routines.length ? <Text color="textMuted">{t('Aucune routine. Touche « Modifier » pour en placer sur tes jours.', 'No routine. Tap “Edit” to place some on your days.')}</Text> : null}

      {data.upcoming.length ? <SectionTitle>{t('Prochaines séances', 'Upcoming sessions')}</SectionTitle> : null}
      {data.upcoming.map((p) => (
        <Row key={p.id} style={{ justifyContent: 'space-between' }}>
          <Text>{formatDay(p.scheduled_on)}</Text>
          <Text color="textMuted">{routineName(p.routine_id)}</Text>
        </Row>
      ))}

      <Button
        label={t('Supprimer le programme', 'Delete the program')}
        variant="ghost"
        size="sm"
        icon={<Trash2 color={colors.accent} size={16} />}
        style={{ marginTop: space[5], alignSelf: 'flex-start' }}
        onPress={async () => {
          if (!(await confirm(t('Supprimer ce programme ?', 'Delete this program?'), t('Les routines et l’historique des séances sont conservés.', 'Routines and workout history are kept.'), t('Supprimer', 'Delete')))) return;
          await deleteProgram(db, id);
          router.back();
        }}
      />
    </Screen>
  );
}
