import { router } from 'expo-router';
import { ChevronRight, Flame, Play } from 'lucide-react-native';
import { View } from 'react-native';

import { getMessages, getTrackStates } from '@/coach/engine';
import { useDb, useLoad, useProfile } from '@/data/hooks';
import { upcomingSessions } from '@/data/programs';
import { addDays, formatDay, levelForXp, localDate, weekday, WEEKDAY_SHORT } from '@/data/util';
import { startWorkout, weekStats } from '@/data/workouts';
import { radius, space, useTheme } from '@/theme/theme';
import { CoachCard } from '@/ui/CoachCard';
import { Button, Card, EmptyState, ProgressBar, programColor, Row, Screen, SectionTitle, Text } from '@/ui/primitives';

export default function Today() {
  const db = useDb();
  const { colors, scheme } = useTheme();
  const { profile } = useProfile();
  const { data, reload } = useLoad(async (d) => ({
    upcoming: await upcomingSessions(d, 7),
    messages: await getMessages(d),
    tracks: await getTrackStates(d),
    week: await weekStats(d),
    xp: (await d.getFirstAsync<{ xp: number }>('select xp from profile where id = 1'))?.xp ?? 0,
    open: await d.getFirstAsync<{ id: string; routine_name: string }>("select id, routine_name from workout_sessions where status = 'in_progress' order by started_at desc limit 1"),
  }));

  const today = localDate();
  // several programs can be active: today may hold more than one session
  const todays = (data?.upcoming ?? []).filter((s) => s.scheduled_on === today);
  const todo = todays.filter((s) => s.status === 'planned');
  const next = todo.length ? null : (data?.upcoming ?? []).find((s) => s.status === 'planned' && s.scheduled_on > today);
  const lvl = levelForXp(data?.xp ?? 0);

  async function start(routineId: string, plannedId: string) {
    const id = await startWorkout(db, { routineId, plannedSessionId: plannedId });
    router.push(`/workout/${id}`);
  }

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <Text variant="sm" color="textMuted">
            {formatDay(today)}
          </Text>
          <Text variant="2xl" header>
            {profile?.display_name ? `Salut ${profile.display_name}` : 'Aujourd’hui'}
          </Text>
        </View>
        <View accessibilityLabel={`Niveau ${lvl.level}`} style={{ alignItems: 'center', backgroundColor: colors.accentSoft, borderRadius: radius.lg, padding: space[2], minWidth: 64 }}>
          <Text variant="xs" color="accentStrong">
            Niveau
          </Text>
          <Text variant="xl" color="accentStrong">
            {lvl.level}
          </Text>
        </View>
      </Row>
      <ProgressBar value={lvl.into / lvl.span} label={`${lvl.into} XP sur ${lvl.span} avant le niveau suivant`} />

      {/* week strip */}
      <Row gap={1}>
        {Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((d) => {
          const day = (data?.upcoming ?? []).filter((s) => s.scheduled_on === d);
          const isT = d === today;
          return (
            <View
              key={d}
              accessibilityLabel={`${formatDay(d)}${day.length ? `, ${day.map((s) => s.routine_name).join(', ')}` : ', repos'}`}
              style={{
                flex: 1,
                paddingVertical: space[2],
                borderRadius: radius.md,
                alignItems: 'center',
                gap: 4,
                backgroundColor: isT ? colors.accent : colors.surface,
              }}>
              <Text variant="xs" color={isT ? 'onAccent' : 'textMuted'}>
                {WEEKDAY_SHORT[weekday(d) - 1]}
              </Text>
              <Text weight="700" color={isT ? 'onAccent' : 'text'}>
                {Number(d.slice(8))}
              </Text>
              <View style={{ flexDirection: 'row', gap: 2, height: 6 }}>
                {day.slice(0, 3).map((s) => (
                  <View
                    key={s.id}
                    style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: isT ? colors.onAccent : programColor(s.color, scheme), opacity: s.status === 'done' ? 0.4 : 1 }}
                  />
                ))}
              </View>
            </View>
          );
        })}
      </Row>

      {data?.open ? (
        <Card tone="accent">
          <Text weight="700">Séance en cours : {data.open.routine_name}</Text>
          <Button label="Reprendre" onPress={() => router.push(`/workout/${data.open!.id}`)} icon={<Play color={colors.onAccent} size={18} />} />
        </Card>
      ) : null}

      {todo.map((s) => (
        <Card key={s.id}>
          <Row style={{ alignItems: 'stretch' }}>
            <View style={{ width: 6, borderRadius: radius.pill, backgroundColor: programColor(s.color, scheme) }} />
            <View style={{ flex: 1, gap: space[1] }}>
              <Text variant="sm" color="textMuted">
                Aujourd’hui · {s.journey_name}
              </Text>
              <Text variant="xl">{s.routine_name}</Text>
              <Text color="textMuted">Environ {s.est_minutes ?? 30} min</Text>
            </View>
          </Row>
          <Button label="Commencer" size="lg" onPress={() => start(s.routine_id, s.id)} icon={<Play color={colors.onAccent} size={20} />} />
        </Card>
      ))}
      {todays.length && !todo.length ? (
        <Card tone="accent">
          <Text weight="700">Séance{todays.length > 1 ? 's' : ''} du jour terminée{todays.length > 1 ? 's' : ''}</Text>
          <Text color="textMuted">Récupère bien. {next ? `Prochaine : ${next.routine_name}, ${formatDay(next.scheduled_on)}.` : ''}</Text>
        </Card>
      ) : null}
      {!data || todo.length || todays.length ? null : next ? (
        <Card>
          <Row style={{ alignItems: 'stretch' }}>
            <View style={{ width: 6, borderRadius: radius.pill, backgroundColor: programColor(next.color, scheme) }} />
            <View style={{ flex: 1, gap: space[1] }}>
              <Text variant="sm" color="textMuted">
                Repos aujourd’hui · prochaine séance {formatDay(next.scheduled_on)}
              </Text>
              <Text variant="xl">{next.routine_name}</Text>
              <Text color="textMuted">
                {next.journey_name} · environ {next.est_minutes ?? 30} min
              </Text>
            </View>
          </Row>
          <Button label="La faire maintenant" variant="secondary" onPress={() => start(next.routine_id, next.id)} icon={<Play color={colors.text} size={18} />} />
        </Card>
      ) : (
        <EmptyState
          title="Aucune séance prévue"
          body="Crée ou active un programme pour remplir ta semaine."
          action={<Button label="Voir les programmes" onPress={() => router.push('/programs')} />}
        />
      )}

      <Card>
        <Row>
          <Flame color={colors.warning} size={20} />
          <Text weight="600">7 derniers jours</Text>
        </Row>
        <Text color="textMuted">
          {data?.week?.sessions ?? 0} séance{(data?.week?.sessions ?? 0) > 1 ? 's' : ''} · {data?.week?.sets ?? 0} séries
        </Text>
      </Card>

      <SectionTitle
        action={<Button label="Tout voir" variant="ghost" size="sm" onPress={() => router.push('/coach')} icon={<ChevronRight color={colors.accent} size={16} />} />}>
        Coach
      </SectionTitle>
      {(data?.messages ?? []).slice(0, 3).map((m) => (
        <CoachCard key={m.id} message={m} onChange={reload} />
      ))}
      {(data?.tracks ?? []).slice(0, 5).map((t) => (
        <Card key={t.track_id} onPress={() => router.push('/coach')} accessibilityLabel={`${t.name}, palier ${t.current_tier} sur ${t.max_tier}`}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text weight="600">{t.name}</Text>
            <Text variant="sm" color="textMuted">
              Palier {t.current_tier}/{t.max_tier} · {t.tier?.name}
            </Text>
          </Row>
          <ProgressBar value={t.progress} label={`Progression vers le palier suivant : ${Math.round(t.progress * 100)} %`} />
        </Card>
      ))}
    </Screen>
  );
}
