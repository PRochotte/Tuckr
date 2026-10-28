import { router } from 'expo-router';
import { Trophy } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { useLoad } from '@/data/hooks';
import { listMeasures, measureInfo, TEST_KINDS, type MeasureKind } from '@/data/measures';
import { formatPace, pace, runKindLabel, runsSince, weeklyRunKm } from '@/data/runs';
import { dailySets, exerciseSeries, loggedExercises, muscleSets, periodTotals, periodWeeks, weeklyStats, weekStreak } from '@/data/stats';
import { formatDay, levelForXp, localDate } from '@/data/util';
import { history, personalRecords } from '@/data/workouts';
import { space, useTheme } from '@/theme/theme';
import { CalendarHeatmap, ChartCard, ColumnChart, compact, DataTable, LineChart, StatTile } from '@/ui/charts';
import { Button, Card, Chip, EmptyState, ProgressBar, Row, Screen, SectionTitle, Segmented, Text } from '@/ui/primitives';
import { locale, t } from '@/i18n';

const periods = () => [
  { weeks: 4, label: t('4 sem.', '4 wk') },
  { weeks: 12, label: t('12 sem.', '12 wk') },
  { weeks: 26, label: t('6 mois', '6 mo') },
  { weeks: 52, label: t('1 an', '1 yr') },
];

const short = (date: string) => `${Number(date.slice(8))}/${Number(date.slice(5, 7))}`;
const weekTitle = (monday: string) => t(`Semaine du ${formatDay(monday).replace(/^\S+ /, '')}`, `Week of ${formatDay(monday).replace(/^\S+ /, '')}`);

export default function Progress() {
  const { colors } = useTheme();
  const [weeks, setWeeks] = useState(12);
  const [exercise, setExercise] = useState<string | null>(null);
  const [metric, setMetric] = useState<'reps' | 'load'>('reps');
  const [testKind, setTestKind] = useState<MeasureKind>('max_pullups');
  const [muscleDays, setMuscleDays] = useState<7 | 28>(28);
  const today = localDate();

  // the period filter scopes every chart and tile below it
  const { data } = useLoad(
    async (d) => ({
      totals: await periodTotals(d, weeks),
      weekly: await weeklyStats(d, weeks),
      daily: await dailySets(d, Math.min(weeks, 26)),
      exercises: await loggedExercises(d),
      prs: await personalRecords(d),
      history: await history(d, 20),
      xp: (await d.getFirstAsync<{ xp: number }>('select xp from profile where id = 1'))?.xp ?? 0,
      runWeeks: await weeklyRunKm(d, weeks),
      runs: await runsSince(d, weeks),
      streak: await weekStreak(d),
      muscles: { 7: await muscleSets(d, 7), 28: await muscleSets(d, 28) },
      measures: await listMeasures(d, [...TEST_KINDS, 'bodyweight', 'waist']),
    }),
    [weeks],
  );
  const chosen = exercise ?? data?.exercises[0]?.id ?? null;
  const chosenEx = data?.exercises.find((e) => e.id === chosen);
  const { data: series } = useLoad(async (d) => (chosen ? exerciseSeries(d, chosen, weeks) : []), [chosen, weeks]);

  const lvl = levelForXp(data?.xp ?? 0);
  const hasLoad = (series ?? []).some((p) => (p.bestLoad ?? 0) > 0);
  const showLoad = hasLoad && metric === 'load';
  const unit = showLoad ? 'kg' : chosenEx?.default_unit === 'seconds' ? 's' : t('rép.', 'reps');
  const hasData = (data?.totals.sessions ?? 0) > 0;
  const heatWeeks = periodWeeks(Math.min(weeks, 26));

  return (
    <Screen>
      <Text variant="2xl" header>
        {t('Progrès', 'Progress')}
      </Text>
      <Row wrap>
        {periods().map((p) => (
          <Chip key={p.weeks} label={p.label} selected={weeks === p.weeks} onPress={() => setWeeks(p.weeks)} />
        ))}
      </Row>

      <Row wrap gap={2}>
        <StatTile label={t('Séances', 'Sessions')} value={String(data?.totals.sessions ?? 0)} />
        <StatTile label={t('Séries', 'Sets')} value={compact(data?.totals.sets ?? 0)} />
        <StatTile label={t('Temps d’entraînement', 'Training time')} value={`${Math.floor((data?.totals.minutes ?? 0) / 60)} h ${String((data?.totals.minutes ?? 0) % 60).padStart(2, '0')}`} />
        <StatTile label={t('Records battus', 'Records beaten')} value={String(data?.totals.prs ?? 0)} />
        <StatTile label={t('Semaines d’affilée', 'Weeks in a row')} value={String(data?.streak ?? 0)} />
      </Row>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text variant="lg">{t('Niveau', 'Level')} {lvl.level}</Text>
          <Text color="textMuted">{data?.xp ?? 0} XP</Text>
        </Row>
        <ProgressBar value={lvl.into / lvl.span} label={t(`${lvl.into} sur ${lvl.span} XP avant le niveau suivant`, `${lvl.into} of ${lvl.span} XP to the next level`)} />
      </Card>

      {data && !hasData ? (
        <EmptyState
          title={t('Pas encore de données sur cette période', 'No data for this period yet')}
          body={t('Termine une séance : tes graphiques se rempliront au fil des semaines.', 'Finish a session: your charts will fill up over the weeks.')}
        />
      ) : null}

      {data && hasData ? (
        <>
          <ChartCard title={t('Séries par semaine', 'Sets per week')} subtitle={t('Touche une barre pour le détail', 'Tap a bar for details')}>
            <ColumnChart
              color={colors.accent}
              data={data.weekly.map((w) => ({ label: short(w.week), value: w.sets, title: `${weekTitle(w.week)} · ${w.sessions} ${w.sessions > 1 ? t('séances', 'sessions') : t('séance', 'session')}` }))}
              describe={(v) => `${v} ${v > 1 ? t('séries', 'sets') : t('série', 'set')}`}
            />
            <DataTable head={[t('Semaine', 'Week'), t('Séances', 'Sessions'), t('Séries', 'Sets'), 'Minutes']} rows={data.weekly.map((w) => [short(w.week), w.sessions, w.sets, w.minutes])} />
          </ChartCard>

          <ChartCard title={t('Régularité', 'Consistency')} subtitle={t(`Séries par jour, ${heatWeeks.length} dernières semaines`, `Sets per day, last ${heatWeeks.length} weeks`)}>
            <CalendarHeatmap
              weeks={heatWeeks}
              values={data.daily}
              color={colors.accent}
              today={today}
              describeDay={(date, v) => `${formatDay(date)} : ${v ? `${v} ${v > 1 ? t('séries', 'sets') : t('série', 'set')}` : t('repos', 'rest')}`}
            />
            <DataTable
              head={[t('Jour', 'Day'), t('Séries', 'Sets')]}
              rows={[...data.daily.entries()].sort(([a], [b]) => (a < b ? 1 : -1)).map(([d, v]) => [formatDay(d), v])}
            />
          </ChartCard>

          <ChartCard title={t('Progression par exercice', 'Progress per exercise')} subtitle={t('Meilleure série de chaque séance · points = records battus', 'Best set of each session · dots = records beaten')}>
            <Row wrap gap={1}>
              {data.exercises.slice(0, 10).map((e) => (
                <Chip key={e.id} label={e.name} selected={chosen === e.id} onPress={() => setExercise(e.id)} />
              ))}
            </Row>
            {hasLoad ? (
              <Segmented
                label={t('Mesure', 'Measure')}
                value={metric}
                onChange={setMetric}
                options={[
                  { value: 'reps', label: chosenEx?.default_unit === 'seconds' ? t('Durée', 'Duration') : t('Répétitions', 'Reps') },
                  { value: 'load', label: t('Lest (kg)', 'Load (kg)') },
                ]}
              />
            ) : null}
            {series && series.length ? (
              <>
                <LineChart
                  area
                  labels={series.map((p) => short(p.date))}
                  titles={series.map((p) => `${formatDay(p.date)} · ${p.sets} ${p.sets > 1 ? t('séries', 'sets') : t('série', 'set')}${p.bestLoad ? ` · ${t('lest', 'load')} ${p.bestLoad} kg` : ''}${p.pr ? ' · record' : ''}`)}
                  series={[
                    showLoad
                      ? { key: 'load', name: `${chosenEx?.name ?? ''} (${t('lest', 'load')})`, color: colors.accent, values: series.map((p) => p.bestLoad) }
                      : { key: 'best', name: chosenEx?.name ?? '', color: colors.accent, values: series.map((p) => p.best), markers: series.map((p) => p.pr) },
                  ]}
                  describe={(v) => `${v} ${unit}`}
                />
                <DataTable
                  head={hasLoad ? ['Date', t('Meilleure', 'Best'), t('Lest', 'Load'), t('Séries', 'Sets')] : ['Date', t('Meilleure', 'Best'), 'Total', t('Séries', 'Sets')]}
                  rows={series.map((p) => [short(p.date), `${p.best}${p.pr ? ' ★' : ''}`, hasLoad ? (p.bestLoad != null ? `${p.bestLoad} kg` : '—') : p.total, p.sets])}
                />
              </>
            ) : (
              <Text variant="sm" color="textMuted">
                {t('Pas de séance avec cet exercice sur la période.', 'No session with this exercise in this period.')}
              </Text>
            )}
          </ChartCard>

          <ChartCard
            title={t('Qualités travaillées', 'Qualities trained')}
            subtitle={t('Charge par semaine : chaque série compte la note de l’exercice (0 à 10)', 'Load per week: each set counts the exercise’s score (0 to 10)')}>
            <LineChart
              labels={data.weekly.map((w) => short(w.week))}
              titles={data.weekly.map((w) => weekTitle(w.week))}
              series={[
                { key: 's', name: t('Force', 'Strength'), color: colors.qStrength, values: data.weekly.map((w) => w.strength) },
                { key: 'f', name: t('Souplesse', 'Flexibility'), color: colors.qFlexibility, values: data.weekly.map((w) => w.flexibility) },
                { key: 'b', name: t('Équilibre', 'Balance'), color: colors.qBalance, values: data.weekly.map((w) => w.balance) },
                { key: 'c', name: 'Cardio', color: colors.qCardio, values: data.weekly.map((w) => w.cardio) },
              ]}
              describe={(v) => `${Math.round(v)} pts`}
            />
            <DataTable
              head={[t('Semaine', 'Week'), t('Force', 'Str.'), t('Soupl.', 'Flex.'), t('Équil.', 'Bal.'), 'Cardio']}
              rows={data.weekly.map((w) => [short(w.week), w.strength, w.flexibility, w.balance, w.cardio])}
            />
          </ChartCard>
        </>
      ) : null}

      {data && data.runs.length ? (
        <ChartCard title={t('Course à pied', 'Running')} subtitle={t('Kilomètres par semaine, puis allure de chaque sortie', 'Kilometres per week, then the pace of each run')}>
          <ColumnChart
            color={colors.success}
            data={data.runWeeks.map((w) => ({ label: short(w.week), value: w.km, title: `${weekTitle(w.week)} · ${w.runs} ${w.runs > 1 ? t('sorties', 'runs') : t('sortie', 'run')}` }))}
            describe={(v) => `${v} km`}
          />
          <LineChart
            labels={data.runs.map((r) => short(r.run_on))}
            titles={data.runs.map((r) => `${formatDay(r.run_on)} · ${runKindLabel(r.kind)} · ${r.distance_km} km`)}
            series={[{ key: 'pace', name: t('Allure', 'Pace'), color: colors.success, values: data.runs.map((r) => Math.round((pace(r) / 60) * 100) / 100) }]}
            format={(v) => formatPace(v * 60).replace(' /km', '')}
            describe={(v) => formatPace(v * 60)}
          />
          <DataTable
            head={['Date', 'Type', 'km', t('Allure', 'Pace')]}
            rows={[...data.runs].reverse().map((r) => [short(r.run_on), runKindLabel(r.kind), r.distance_km, formatPace(pace(r))])}
          />
        </ChartCard>
      ) : null}

      <ChartCard
        title={t('Muscles travaillés', 'Muscles worked')}
        subtitle={t('Séries par semaine, hors échauffement. Repère : 10 à 20 pour progresser, moins de 4 c’est peu.', 'Sets per week, warm-up excluded. Guide: 10 to 20 to progress, under 4 is little.')}>
        <Row gap={1}>
          <Chip label={t('7 derniers jours', 'Last 7 days')} selected={muscleDays === 7} onPress={() => setMuscleDays(7)} />
          <Chip label={t('4 dernières semaines', 'Last 4 weeks')} selected={muscleDays === 28} onPress={() => setMuscleDays(28)} />
        </Row>
        {(() => {
          const list = data?.muscles[muscleDays] ?? [];
          const low = list.filter((m) => m.perWeek < 4);
          return (
            <>
              {low.length && low.length < list.length ? (
                <Text variant="sm" color="warning">
                  {t('Peu ou pas travaillés', 'Little or not worked')} : {low.map((m) => m.name).join(', ')}
                </Text>
              ) : null}
              {list.map((m) => (
                <View key={m.slug} style={{ gap: 2 }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Text variant="sm">{m.name}</Text>
                    <Text variant="sm" color={m.perWeek < 4 ? 'warning' : 'textMuted'}>
                      {m.perWeek} {t('séries/sem.', 'sets/wk')}
                    </Text>
                  </Row>
                  <ProgressBar value={m.perWeek / 20} color={m.perWeek < 4 ? 'warning' : m.perWeek > 20 ? 'danger' : 'accent'} label={`${m.name} : ${m.perWeek} ${t('séries par semaine', 'sets per week')}`} />
                </View>
              ))}
            </>
          );
        })()}
      </ChartCard>

      <ChartCard title={t('Test du mois', 'Monthly test')} subtitle={t('Ton maximum à chaque test', 'Your max at each test')}>
        <Row wrap gap={1}>
          {TEST_KINDS.map((k) => (
            <Chip key={k} label={measureInfo(k).label} selected={testKind === k} onPress={() => setTestKind(k)} />
          ))}
        </Row>
        {(() => {
          const pts = (data?.measures ?? []).filter((m) => m.kind === testKind);
          return pts.length ? (
            <LineChart
              labels={pts.map((p) => short(p.measured_on))}
              titles={pts.map((p) => formatDay(p.measured_on))}
              series={[{ key: testKind, name: measureInfo(testKind).label, color: colors.accent, values: pts.map((p) => p.value) }]}
              describe={(v) => `${v} ${measureInfo(testKind).unit}`}
            />
          ) : (
            <Text variant="sm" color="textMuted">
              {t('Pas encore de mesure pour ce test.', 'No result for this test yet.')}
            </Text>
          );
        })()}
        <Button label={t('Faire le test du mois', 'Take the monthly test')} size="sm" variant="secondary" onPress={() => router.push('/test')} />
      </ChartCard>

      {(data?.measures ?? []).some((m) => m.kind === 'bodyweight') ? (
        <ChartCard title={t('Poids de corps', 'Body weight')} subtitle={t('Avec le tour de taille quand il est noté', 'With the waist when noted')}>
          {(['bodyweight', 'waist'] as MeasureKind[]).map((k) => {
            const pts = (data?.measures ?? []).filter((m) => m.kind === k);
            return pts.length > 0 ? (
              <LineChart
                key={k}
                labels={pts.map((p) => short(p.measured_on))}
                titles={pts.map((p) => formatDay(p.measured_on))}
                series={[{ key: k, name: measureInfo(k).label, color: k === 'bodyweight' ? colors.accent : colors.success, values: pts.map((p) => p.value) }]}
                describe={(v) => `${v} ${measureInfo(k).unit}`}
              />
            ) : null;
          })}
        </ChartCard>
      ) : null}

      <SectionTitle>{t('Records', 'Records')}</SectionTitle>
      {data && data.prs.length === 0 ? <EmptyState title={t('Pas encore de record', 'No record yet')} body={t('Termine une séance : tes meilleures séries apparaîtront ici.', 'Finish a session: your best sets will show here.')} /> : null}
      {(data?.prs ?? []).slice(0, 15).map((p) => (
        <Row key={`${p.exercise_id}${p.metric}`} style={{ justifyContent: 'space-between', paddingVertical: space[1] }}>
          <Row style={{ flex: 1 }}>
            <Trophy color={colors.warning} size={16} />
            <Text numberOfLines={1} style={{ flex: 1 }}>
              {p.name}
            </Text>
          </Row>
          <Text weight="700">
            {p.metric === 'load_kg' ? `+${p.value} kg` : `${p.value} ${p.metric === 'seconds' ? 's' : t('rép.', 'reps')}`}
          </Text>
        </Row>
      ))}

      <SectionTitle>{t('Historique', 'History')}</SectionTitle>
      {data && data.history.length === 0 ? <EmptyState title={t('Aucune séance terminée', 'No finished session')} /> : null}
      {(data?.history ?? []).map((h) => (
        <Card key={h.id} onPress={() => router.push(`/summary/${h.id}`)} accessibilityLabel={`${h.routine_name}, ${t('voir le bilan', 'see the summary')}`}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text weight="600">{h.routine_name}</Text>
            <Text variant="sm" color="textMuted">
              +{h.xp_earned} XP
            </Text>
          </View>
          <Text variant="sm" color="textMuted">
            {new Date(h.started_at).toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'short' })} · {h.sets} {t('séries', 'sets')}
          </Text>
        </Card>
      ))}
    </Screen>
  );
}
