import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Pause, Pencil, Play, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Platform, View } from 'react-native';

import { deleteProgram, getProgram, setProgramStatus } from '@/data/builder';
import { useDb, useLoad } from '@/data/hooks';
import { getRoutineWithItems } from '@/data/programs';
import { itemSummary } from '@/data/routines';
import { formatDay, localDate, WEEKDAY_LONG } from '@/data/util';
import { startWorkout } from '@/data/workouts';
import { radius, space, useTheme } from '@/theme/theme';
import { Button, Card, programColor, Row, Screen, SectionTitle, Text } from '@/ui/primitives';

function confirm(title: string, body: string, ok: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${body}`));
  return new Promise((resolve) =>
    Alert.alert(title, body, [
      { text: 'Annuler', style: 'cancel', onPress: () => resolve(false) },
      { text: ok, style: 'destructive', onPress: () => resolve(true) },
    ]),
  );
}

const STATUS: Record<string, string> = { active: 'Actif', paused: 'En pause', draft: 'Brouillon', done: 'Terminé', archived: 'Archivé' };

export default function ProgramDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDb();
  const { colors, scheme } = useTheme();
  const [error, setError] = useState<string | null>(null);
  const { data, reload } = useLoad(
    async (d) => {
      const { journey, slots } = await getProgram(d, id);
      const routineIds = [...new Set(slots.map((s) => s.routine_id))];
      const routines = await Promise.all(routineIds.map((r) => getRoutineWithItems(d, r)));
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
              {STATUS[j.status]}
              {j.start_date && j.status === 'active' ? ` · depuis le ${formatDay(j.start_date)}` : ''}
            </Text>
            <Text variant="xl">{j.name}</Text>
            {j.description ? <Text color="textMuted">{j.description}</Text> : null}
            <Text variant="sm" color="textMuted">
              {j.duration_weeks ? `${j.duration_weeks} semaines` : 'Sans fin'} · {j.deload_every_weeks ? `décharge toutes les ${j.deload_every_weeks} semaines` : 'pas de décharge'} · {data.done} séance{data.done > 1 ? 's' : ''} faite{data.done > 1 ? 's' : ''}
            </Text>
          </View>
        </Row>
        <Row wrap>
          {j.status === 'active' ? (
            <Button label="Mettre en pause" size="sm" variant="secondary" icon={<Pause color={colors.text} size={16} />} onPress={() => status('paused')} />
          ) : (
            <Button label="Activer" size="sm" icon={<Play color={colors.onAccent} size={16} />} onPress={() => status('active')} />
          )}
          <Button label="Modifier" size="sm" variant="secondary" icon={<Pencil color={colors.text} size={16} />} onPress={() => router.push(`/program/edit/${id}`)} />
        </Row>
        {error ? (
          <Text variant="sm" color="danger" live>
            {error}
          </Text>
        ) : null}
      </Card>

      <SectionTitle>Semaine type</SectionTitle>
      <Card>
        {[1, 2, 3, 4, 5, 6, 7].map((d) => {
          const names = data.slots.filter((s) => s.day_key === d).map((s) => s.routine_name);
          return (
            <Row key={d} style={{ justifyContent: 'space-between', paddingVertical: 2 }}>
              <Text weight={names.length ? '600' : '400'} color={names.length ? 'text' : 'textMuted'}>
                {WEEKDAY_LONG[d - 1]}
              </Text>
              <Text color={names.length ? 'text' : 'textMuted'} numberOfLines={1} style={{ flex: 1, textAlign: 'right', marginLeft: space[3] }}>
                {names.length ? names.join(' + ') : 'Repos'}
              </Text>
            </Row>
          );
        })}
      </Card>

      <SectionTitle>Routines</SectionTitle>
      {data.routines.map(({ routine, items }) =>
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
            {items.map((it) => (
              <View key={it.id}>
                <Text numberOfLines={1}>{it.exercise_name}</Text>
                <Text variant="xs" color="textMuted">
                  {itemSummary(it)}
                </Text>
              </View>
            ))}
            {!items.length ? <Text color="textMuted">Routine vide : ajoute des exercices.</Text> : null}
            <Row wrap>
              <Button label="Modifier" size="sm" variant="secondary" icon={<Pencil color={colors.text} size={16} />} onPress={() => router.push(`/routine/${routine.id}`)} />
              {items.length ? (
                <Button
                  label="Faire cette routine"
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
      {!data.routines.length ? <Text color="textMuted">Aucune routine. Touche « Modifier » pour en placer sur tes jours.</Text> : null}

      {data.upcoming.length ? <SectionTitle>Prochaines séances</SectionTitle> : null}
      {data.upcoming.map((p) => (
        <Row key={p.id} style={{ justifyContent: 'space-between' }}>
          <Text>{formatDay(p.scheduled_on)}</Text>
          <Text color="textMuted">{routineName(p.routine_id)}</Text>
        </Row>
      ))}

      <Button
        label="Supprimer le programme"
        variant="ghost"
        size="sm"
        icon={<Trash2 color={colors.accent} size={16} />}
        style={{ marginTop: space[5], alignSelf: 'flex-start' }}
        onPress={async () => {
          if (!(await confirm('Supprimer ce programme ?', 'Les routines et l’historique des séances sont conservés.', 'Supprimer'))) return;
          await deleteProgram(db, id);
          router.back();
        }}
      />
    </Screen>
  );
}
