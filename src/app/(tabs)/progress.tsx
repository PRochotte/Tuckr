import { router } from 'expo-router';
import { Trophy } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { useLoad } from '@/data/hooks';
import { dailySets, exerciseSeries, loggedExercises, periodTotals, periodWeeks, weeklyStats } from '@/data/stats';
import { formatDay, levelForXp, localDate } from '@/data/util';
import { history, personalRecords } from '@/data/workouts';
import { space, useTheme } from '@/theme/theme';
import { CalendarHeatmap, ChartCard, ColumnChart, compact, DataTable, LineChart, StatTile } from '@/ui/charts';
import { Card, Chip, EmptyState, ProgressBar, Row, Screen, SectionTitle, Segmented, Text } from '@/ui/primitives';

const PERIODS = [
  { weeks: 4, label: '4 sem.' },
  { weeks: 12, label: '12 sem.' },
  { weeks: 26, label: '6 mois' },
  { weeks: 52, label: '1 an' },
];

const short = (date: string) => `${Number(date.slice(8))}/${Number(date.slice(5, 7))}`;
const weekTitle = (monday: string) => `Semaine du ${formatDay(monday).replace(/^\S+ /, '')}`;

export default function Progress() {
  const { colors } = useTheme();
  const [weeks, setWeeks] = useState(12);
  const [exercise, setExercise] = useState<string | null>(null);
  const [metric, setMetric] = useState<'reps' | 'load'>('reps');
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
    }),
    [weeks],
  );
  const chosen = exercise ?? data?.exercises[0]?.id ?? null;
  const chosenEx = data?.exercises.find((e) => e.id === chosen);
  const { data: series } = useLoad(async (d) => (chosen ? exerciseSeries(d, chosen, weeks) : []), [chosen, weeks]);

  const lvl = levelForXp(data?.xp ?? 0);
  const hasLoad = (series ?? []).some((p) => (p.bestLoad ?? 0) > 0);
  const showLoad = hasLoad && metric === 'load';
  const unit = showLoad ? 'kg' : chosenEx?.default_unit === 'seconds' ? 's' : 'rép.';
  const hasData = (data?.totals.sessions ?? 0) > 0;
  const heatWeeks = periodWeeks(Math.min(weeks, 26));

  return (
    <Screen>
      <Text variant="2xl" header>
        Progrès
      </Text>
      <Row wrap>
        {PERIODS.map((p) => (
          <Chip key={p.weeks} label={p.label} selected={weeks === p.weeks} onPress={() => setWeeks(p.weeks)} />
        ))}
      </Row>

      <Row wrap gap={2}>
        <StatTile label="Séances" value={String(data?.totals.sessions ?? 0)} />
        <StatTile label="Séries" value={compact(data?.totals.sets ?? 0)} />
        <StatTile label="Temps d’entraînement" value={`${Math.floor((data?.totals.minutes ?? 0) / 60)} h ${String((data?.totals.minutes ?? 0) % 60).padStart(2, '0')}`} />
        <StatTile label="Records battus" value={String(data?.totals.prs ?? 0)} />
      </Row>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text variant="lg">Niveau {lvl.level}</Text>
          <Text color="textMuted">{data?.xp ?? 0} XP</Text>
        </Row>
        <ProgressBar value={lvl.into / lvl.span} label={`${lvl.into} sur ${lvl.span} XP avant le niveau suivant`} />
      </Card>

      {data && !hasData ? (
        <EmptyState title="Pas encore de données sur cette période" body="Termine une séance : tes graphiques se rempliront au fil des semaines." />
      ) : null}

      {data && hasData ? (
        <>
          <ChartCard title="Séries par semaine" subtitle="Touche une barre pour le détail">
            <ColumnChart
              color={colors.accent}
              data={data.weekly.map((w) => ({ label: short(w.week), value: w.sets, title: `${weekTitle(w.week)} · ${w.sessions} séance${w.sessions > 1 ? 's' : ''}` }))}
              describe={(v) => `${v} série${v > 1 ? 's' : ''}`}
            />
            <DataTable head={['Semaine', 'Séances', 'Séries', 'Minutes']} rows={data.weekly.map((w) => [short(w.week), w.sessions, w.sets, w.minutes])} />
          </ChartCard>

          <ChartCard title="Régularité" subtitle={`Séries par jour, ${heatWeeks.length} dernières semaines`}>
            <CalendarHeatmap
              weeks={heatWeeks}
              values={data.daily}
              color={colors.accent}
              today={today}
              describeDay={(date, v) => `${formatDay(date)} : ${v ? `${v} série${v > 1 ? 's' : ''}` : 'repos'}`}
            />
            <DataTable
              head={['Jour', 'Séries']}
              rows={[...data.daily.entries()].sort(([a], [b]) => (a < b ? 1 : -1)).map(([d, v]) => [formatDay(d), v])}
            />
          </ChartCard>

          <ChartCard title="Progression par exercice" subtitle="Meilleure série de chaque séance · points = records battus">
            <Row wrap gap={1}>
              {data.exercises.slice(0, 10).map((e) => (
                <Chip key={e.id} label={e.name} selected={chosen === e.id} onPress={() => setExercise(e.id)} />
              ))}
            </Row>
            {hasLoad ? (
              <Segmented
                label="Mesure"
                value={metric}
                onChange={setMetric}
                options={[
                  { value: 'reps', label: chosenEx?.default_unit === 'seconds' ? 'Durée' : 'Répétitions' },
                  { value: 'load', label: 'Lest (kg)' },
                ]}
              />
            ) : null}
            {series && series.length ? (
              <>
                <LineChart
                  area
                  labels={series.map((p) => short(p.date))}
                  titles={series.map((p) => `${formatDay(p.date)} · ${p.sets} série${p.sets > 1 ? 's' : ''}${p.bestLoad ? ` · lest ${p.bestLoad} kg` : ''}${p.pr ? ' · record' : ''}`)}
                  series={[
                    showLoad
                      ? { key: 'load', name: `${chosenEx?.name ?? ''} (lest)`, color: colors.accent, values: series.map((p) => p.bestLoad) }
                      : { key: 'best', name: chosenEx?.name ?? '', color: colors.accent, values: series.map((p) => p.best), markers: series.map((p) => p.pr) },
                  ]}
                  describe={(v) => `${v} ${unit}`}
                />
                <DataTable
                  head={hasLoad ? ['Date', 'Meilleure', 'Lest', 'Séries'] : ['Date', 'Meilleure', 'Total', 'Séries']}
                  rows={series.map((p) => [short(p.date), `${p.best}${p.pr ? ' ★' : ''}`, hasLoad ? (p.bestLoad != null ? `${p.bestLoad} kg` : '—') : p.total, p.sets])}
                />
              </>
            ) : (
              <Text variant="sm" color="textMuted">
                Pas de séance avec cet exercice sur la période.
              </Text>
            )}
          </ChartCard>

          <ChartCard title="Qualités travaillées" subtitle="Charge par semaine : chaque série compte la note de l’exercice (0 à 10)">
            <LineChart
              labels={data.weekly.map((w) => short(w.week))}
              titles={data.weekly.map((w) => weekTitle(w.week))}
              series={[
                { key: 's', name: 'Force', color: colors.qStrength, values: data.weekly.map((w) => w.strength) },
                { key: 'f', name: 'Souplesse', color: colors.qFlexibility, values: data.weekly.map((w) => w.flexibility) },
                { key: 'b', name: 'Équilibre', color: colors.qBalance, values: data.weekly.map((w) => w.balance) },
                { key: 'c', name: 'Cardio', color: colors.qCardio, values: data.weekly.map((w) => w.cardio) },
              ]}
              describe={(v) => `${Math.round(v)} pts`}
            />
            <DataTable
              head={['Semaine', 'Force', 'Soupl.', 'Équil.', 'Cardio']}
              rows={data.weekly.map((w) => [short(w.week), w.strength, w.flexibility, w.balance, w.cardio])}
            />
          </ChartCard>
        </>
      ) : null}

      <SectionTitle>Records</SectionTitle>
      {data && data.prs.length === 0 ? <EmptyState title="Pas encore de record" body="Termine une séance : tes meilleures séries apparaîtront ici." /> : null}
      {(data?.prs ?? []).slice(0, 15).map((p) => (
        <Row key={`${p.exercise_id}${p.metric}`} style={{ justifyContent: 'space-between', paddingVertical: space[1] }}>
          <Row style={{ flex: 1 }}>
            <Trophy color={colors.warning} size={16} />
            <Text numberOfLines={1} style={{ flex: 1 }}>
              {p.name}
            </Text>
          </Row>
          <Text weight="700">
            {p.metric === 'load_kg' ? `+${p.value} kg` : `${p.value} ${p.metric === 'seconds' ? 's' : 'rép.'}`}
          </Text>
        </Row>
      ))}

      <SectionTitle>Historique</SectionTitle>
      {data && data.history.length === 0 ? <EmptyState title="Aucune séance terminée" /> : null}
      {(data?.history ?? []).map((h) => (
        <Card key={h.id} onPress={() => router.push(`/summary/${h.id}`)} accessibilityLabel={`${h.routine_name}, voir le bilan`}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text weight="600">{h.routine_name}</Text>
            <Text variant="sm" color="textMuted">
              +{h.xp_earned} XP
            </Text>
          </View>
          <Text variant="sm" color="textMuted">
            {new Date(h.started_at).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })} · {h.sets} séries
          </Text>
        </Card>
      ))}
    </Screen>
  );
}
