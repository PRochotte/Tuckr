import { router } from 'expo-router';
import { ChevronRight, Flame, Footprints, Play, Plus } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { getMessages, getTrackStates } from '@/coach/engine';
import { useDb, useLoad, useProfile } from '@/data/hooks';
import { upcomingSessions } from '@/data/programs';
import { getRunSettings, nextRun } from '@/data/runs';
import type { Place } from '@/data/types';
import { addDays, formatDay, levelForXp, localDate, weekday, weekdayShort } from '@/data/util';
import { placeLabel, routineForPlace, startWorkout, weekStats } from '@/data/workouts';
import { radius, space, useTheme } from '@/theme/theme';
import { CoachCard } from '@/ui/CoachCard';
import { Button, Card, EmptyState, ProgressBar, programColor, Row, Screen, SectionTitle, Text } from '@/ui/primitives';
import { t } from '@/i18n';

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
    run: await nextRun(d),
    runDays: (await getRunSettings(d)).days,
    ranThisWeek: await d.getAllAsync<{ run_on: string }>('select run_on from runs where run_on >= ?', localDate()),
  }));

  const today = localDate();
  // several programs can be active: today may hold more than one session
  const todays = (data?.upcoming ?? []).filter((s) => s.scheduled_on === today);
  const todo = todays.filter((s) => s.status === 'planned');
  const next = todo.length ? null : (data?.upcoming ?? []).find((s) => s.status === 'planned' && s.scheduled_on > today);
  const lvl = levelForXp(data?.xp ?? 0);

  async function start(routineId: string | null, plannedId?: string, place?: Place) {
    const id = await startWorkout(db, { routineId, plannedSessionId: plannedId, place });
    router.push(`/workout/${id}`);
  }

  // a planned session asks where you are and starts the right version; either one ticks the same day of the program
  function startButtons(s: NonNullable<typeof data>['upcoming'][number], question: string, variant: 'primary' | 'secondary') {
    const icon = <Play color={variant === 'primary' ? colors.onAccent : colors.text} size={18} />;
    return (
      <>
        <Text weight="600">{question}</Text>
        {(['home', 'away'] as const).map((place) => (
          <Button key={place} label={placeLabel(place)} size="lg" variant={variant} onPress={async () => start(await routineForPlace(db, s.id, place === 'away'), s.id, place)} icon={icon} />
        ))}
      </>
    );
  }

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <Text variant="sm" color="textMuted">
            {formatDay(today)}
          </Text>
          <Text variant="2xl" header>
            {profile?.display_name ? t(`Salut ${profile.display_name}`, `Hi ${profile.display_name}`) : t('Aujourd’hui', 'Today')}
          </Text>
        </View>
        <View accessibilityLabel={t(`Niveau ${lvl.level}`, `Level ${lvl.level}`)} style={{ alignItems: 'center', backgroundColor: colors.accentSoft, borderRadius: radius.lg, padding: space[2], minWidth: 64 }}>
          <Text variant="xs" color="accentStrong">
            {t('Niveau', 'Level')}
          </Text>
          <Text variant="xl" color="accentStrong">
            {lvl.level}
          </Text>
        </View>
      </Row>
      <ProgressBar value={lvl.into / lvl.span} label={t(`${lvl.into} XP sur ${lvl.span} avant le niveau suivant`, `${lvl.into} of ${lvl.span} XP to the next level`)} />

      {/* week strip */}
      <Row gap={1}>
        {Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((d) => {
          const day = (data?.upcoming ?? []).filter((s) => s.scheduled_on === d);
          const runDay = (data?.runDays ?? []).includes(weekday(d));
          const ran = (data?.ranThisWeek ?? []).some((r) => r.run_on === d);
          const isT = d === today;
          return (
            <View
              key={d}
              accessibilityLabel={`${formatDay(d)}${day.length ? `, ${day.map((s) => s.routine_name).join(', ')}` : t(', repos', ', rest')}`}
              style={{
                flex: 1,
                paddingVertical: space[2],
                borderRadius: radius.md,
                alignItems: 'center',
                gap: 4,
                backgroundColor: isT ? colors.accent : colors.surface,
              }}>
              <Text variant="xs" color={isT ? 'onAccent' : 'textMuted'}>
                {weekdayShort()[weekday(d) - 1]}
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
                {/* running day: a small square, apart from the program dots */}
                {runDay ? <View style={{ width: 6, height: 6, borderRadius: 1, backgroundColor: isT ? colors.onAccent : colors.success, opacity: ran ? 0.4 : 1 }} /> : null}
              </View>
            </View>
          );
        })}
      </Row>

      {data?.open ? (
        <Card tone="accent">
          <Text weight="700">{t('Séance en cours', 'Workout in progress')} : {data.open.routine_name}</Text>
          <Button label={t('Reprendre', 'Resume')} onPress={() => router.push(`/workout/${data.open!.id}`)} icon={<Play color={colors.onAccent} size={18} />} />
        </Card>
      ) : null}

      {todo.map((s) => (
        <Card key={s.id}>
          <Row style={{ alignItems: 'stretch' }}>
            <View style={{ width: 6, borderRadius: radius.pill, backgroundColor: programColor(s.color, scheme) }} />
            <View style={{ flex: 1, gap: space[1] }}>
              <Text variant="sm" color="textMuted">
                {t('Aujourd’hui', 'Today')} · {s.journey_name}
              </Text>
              <Text variant="xl">{s.routine_name}</Text>
              <Text color="textMuted">{t(`Environ ${s.est_minutes ?? 30} min`, `About ${s.est_minutes ?? 30} min`)}</Text>
            </View>
          </Row>
          {startButtons(s, t('Tu t’entraînes où ?', 'Where are you training?'), 'primary')}
        </Card>
      ))}
      {todays.length && !todo.length ? (
        <Card tone="accent">
          <Text weight="700">{todays.length > 1 ? t('Séances du jour terminées', 'Today’s sessions done') : t('Séance du jour terminée', 'Today’s session done')}</Text>
          <Text color="textMuted">
            {t('Récupère bien.', 'Recover well.')} {next ? t(`Prochaine : ${next.routine_name}, ${formatDay(next.scheduled_on)}.`, `Next: ${next.routine_name}, ${formatDay(next.scheduled_on)}.`) : ''}
          </Text>
        </Card>
      ) : null}
      {!data || todo.length || todays.length ? null : next ? (
        <Card>
          <Row style={{ alignItems: 'stretch' }}>
            <View style={{ width: 6, borderRadius: radius.pill, backgroundColor: programColor(next.color, scheme) }} />
            <View style={{ flex: 1, gap: space[1] }}>
              <Text variant="sm" color="textMuted">
                {t('Repos aujourd’hui · prochaine séance', 'Rest day · next session')} {formatDay(next.scheduled_on)}
              </Text>
              <Text variant="xl">{next.routine_name}</Text>
              <Text color="textMuted">
                {next.journey_name} · {t(`environ ${next.est_minutes ?? 30} min`, `about ${next.est_minutes ?? 30} min`)}
              </Text>
            </View>
          </Row>
          {startButtons(next, t('La faire maintenant ?', 'Do it now?'), 'secondary')}
        </Card>
      ) : (
        <EmptyState
          title={t('Aucune séance prévue', 'No session planned')}
          body={t('Crée ou active un programme pour remplir ta semaine.', 'Create or activate a program to fill your week.')}
          action={<Button label={t('Voir les programmes', 'See programs')} onPress={() => router.push('/programs')} />}
        />
      )}

      {/* any day: a session off the plan, without building a routine first */}
      {data && !data.open ? (
        <Card>
          <Text weight="600">{t('Envie d’autre chose ?', 'Fancy something else?')}</Text>
          <Text variant="sm" color="textMuted">
            {t('Une routine fait avancer ton programme le jour où tu la fais. En séance libre, tu ajoutes les exercices au fur et à mesure. Une course faite ? Note-la avec les chiffres de Strava.', 'A routine moves your program on the day you do it. In a free session, add exercises as you go. Been for a run? Log it with your Strava figures.')}
          </Text>
          <Row gap={2}>
            <View style={{ flex: 1 }}>
              <Button label={t('Séance libre', 'Free session')} variant="secondary" onPress={() => start(null)} icon={<Plus color={colors.text} size={18} />} />
            </View>
            <View style={{ flex: 1 }}>
              <Button label={t('Choisir une routine', 'Pick a routine')} variant="secondary" onPress={() => router.push({ pathname: '/programs', params: { tab: 'routines', at: String(Date.now()) } })} />
            </View>
          </Row>
          <Button label={t('J’ai couru', 'I went for a run')} variant="secondary" onPress={() => router.push('/run/new')} icon={<Footprints color={colors.text} size={18} />} />
        </Card>
      ) : null}

      {data?.run ? (
        <Card tone={data.run.date === today ? 'accent' : 'default'}>
          {/* only the text opens the running page: a pressable card cannot hold the log button */}
          <Pressable accessibilityRole="button" accessibilityLabel={`${t('Course', 'Run')} : ${data.run.title}`} onPress={() => router.push('/run')} style={{ gap: space[1] }}>
            <Row>
              <Footprints color={colors.success} size={20} />
              <Text variant="sm" color="textMuted">
                {data.run.date === today ? t('Course aujourd’hui', 'Run today') : `${t('Prochaine course', 'Next run')} · ${formatDay(data.run.date)}`}
              </Text>
            </Row>
            <Text variant="lg">{data.run.title}</Text>
          </Pressable>
          {data.run.date === today ? (
            <>
              <Text color="textMuted">{data.run.detail}</Text>
              <Button
                label={t('Enregistrer ma course', 'Log my run')}
                variant="secondary"
                onPress={() => router.push({ pathname: '/run/new', params: { kind: data.run!.kind, km: data.run!.distance_km ? String(data.run!.distance_km) : '' } })}
              />
            </>
          ) : null}
        </Card>
      ) : null}

      <Card>
        <Row>
          <Flame color={colors.warning} size={20} />
          <Text weight="600">{t('7 derniers jours', 'Last 7 days')}</Text>
        </Row>
        <Text color="textMuted">
          {data?.week?.sessions ?? 0} {(data?.week?.sessions ?? 0) > 1 ? t('séances', 'sessions') : t('séance', 'session')} · {data?.week?.sets ?? 0} {t('séries', 'sets')}
        </Text>
      </Card>

      <SectionTitle
        action={<Button label={t('Tout voir', 'See all')} variant="ghost" size="sm" onPress={() => router.push('/coach')} icon={<ChevronRight color={colors.accent} size={16} />} />}>
        Coach
      </SectionTitle>
      {(data?.messages ?? []).slice(0, 3).map((m) => (
        <CoachCard key={m.id} message={m} onChange={reload} />
      ))}
      {(data?.tracks ?? []).slice(0, 5).map((tk) => (
        <Card key={tk.track_id} onPress={() => router.push('/coach')} accessibilityLabel={t(`${tk.name}, palier ${tk.current_tier} sur ${tk.max_tier}`, `${tk.name}, tier ${tk.current_tier} of ${tk.max_tier}`)}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text weight="600">{tk.name}</Text>
            <Text variant="sm" color="textMuted">
              {t('Palier', 'Tier')} {tk.current_tier}/{tk.max_tier} · {tk.tier?.name}
            </Text>
          </Row>
          <ProgressBar value={tk.progress} label={t(`Progression vers le palier suivant : ${Math.round(tk.progress * 100)} %`, `Progress to the next tier: ${Math.round(tk.progress * 100)}%`)} />
        </Card>
      ))}
    </Screen>
  );
}
