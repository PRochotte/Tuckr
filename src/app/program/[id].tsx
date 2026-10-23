import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Play } from 'lucide-react-native';
import { View } from 'react-native';

import { useDb, useLoad } from '@/data/hooks';
import { getRoutineWithItems, materialize } from '@/data/programs';
import type { Journey } from '@/data/types';
import { formatDay, localDate, nowIso, WEEKDAY_LONG } from '@/data/util';
import { startWorkout } from '@/data/workouts';
import { space, useTheme } from '@/theme/theme';
import { Button, Card, Row, Screen, SectionTitle, Text } from '@/ui/primitives';

export default function ProgramDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDb();
  const { colors } = useTheme();
  const { data, reload } = useLoad(
    async (d) => {
      const journey = await d.getFirstAsync<Journey>('select * from journeys where id = ?', id);
      const slots = await d.getAllAsync<{ day_key: number; routine_id: string }>('select day_key, routine_id from journey_slots where journey_id = ? order by day_key, position', id);
      const routineIds = [...new Set(slots.map((s) => s.routine_id))];
      const routines = await Promise.all(routineIds.map((r) => getRoutineWithItems(d, r)));
      const upcoming = await d.getAllAsync<{ id: string; scheduled_on: string; routine_id: string; status: string }>(
        "select id, scheduled_on, routine_id, status from planned_sessions where journey_id = ? and scheduled_on >= ? order by scheduled_on limit 6",
        id, localDate(),
      );
      return { journey, slots, routines, upcoming };
    },
    [id],
  );
  if (!data?.journey) return <Screen>{null}</Screen>;
  const j = data.journey;
  const routineName = (rid: string) => data.routines.find((r) => r.routine?.id === rid)?.routine?.name ?? '';

  async function setStatus(status: Journey['status']) {
    if (status === 'active') await db.runAsync("update journeys set status = 'paused' where status = 'active' and id != ?", id);
    await db.runAsync('update journeys set status = ?, start_date = coalesce(start_date, ?), updated_at = ? where id = ?', status, localDate(), nowIso(), id);
    if (status === 'active') await materialize(db, id);
    reload();
  }

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: j.name }} />
      <Card>
        <Text variant="xl">{j.name}</Text>
        {j.description ? <Text color="textMuted">{j.description}</Text> : null}
        <Text variant="sm" color="textMuted">
          {j.duration_weeks ?? '∞'} semaines · {j.session_minutes ?? '?'} min par séance · décharge toutes les {j.deload_every_weeks ?? '—'} semaines
        </Text>
        <Row>
          {j.status === 'active' ? (
            <Button label="Mettre en pause" variant="secondary" onPress={() => setStatus('paused')} style={{ flex: 1 }} />
          ) : (
            <Button label="Activer ce programme" onPress={() => setStatus('active')} style={{ flex: 1 }} />
          )}
        </Row>
      </Card>

      <SectionTitle>Semaine type</SectionTitle>
      {data.slots.map((s, i) => (
        <Row key={`${s.day_key}-${i}`} style={{ justifyContent: 'space-between', paddingVertical: space[1] }}>
          <Text weight="600">{WEEKDAY_LONG[s.day_key - 1]}</Text>
          <Text color="textMuted">{routineName(s.routine_id)}</Text>
        </Row>
      ))}

      <SectionTitle>Routines</SectionTitle>
      {data.routines.map(({ routine, items }) =>
        routine ? (
          <Card key={routine.id}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text variant="lg">{routine.name}</Text>
              <Text variant="sm" color="textMuted">
                ~{routine.est_minutes} min
              </Text>
            </Row>
            {items.map((it) => (
              <Row key={it.id} style={{ justifyContent: 'space-between' }}>
                <Text style={{ flex: 1 }} numberOfLines={1}>
                  {it.exercise_name}
                </Text>
                <Text variant="sm" color="textMuted">
                  {it.sets_max} × {it.target_min}–{it.target_max} {it.unit === 'seconds' ? 's' : 'rép.'} · repos {it.rest_seconds}s
                </Text>
              </Row>
            ))}
            <Button
              label="Faire cette routine"
              size="sm"
              variant="secondary"
              icon={<Play color={colors.text} size={16} />}
              onPress={async () => router.push(`/workout/${await startWorkout(db, { routineId: routine.id })}`)}
            />
          </Card>
        ) : null,
      )}

      {data.upcoming.length ? <SectionTitle>Prochaines séances</SectionTitle> : null}
      <View style={{ gap: space[1] }}>
        {data.upcoming.map((p) => (
          <Row key={p.id} style={{ justifyContent: 'space-between' }}>
            <Text>{formatDay(p.scheduled_on)}</Text>
            <Text color="textMuted">{routineName(p.routine_id)}</Text>
          </Row>
        ))}
      </View>
    </Screen>
  );
}
