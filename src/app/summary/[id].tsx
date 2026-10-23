import { router, useLocalSearchParams } from 'expo-router';
import { TrendingUp, Trophy } from 'lucide-react-native';
import { View } from 'react-native';

import { useLoad } from '@/data/hooks';
import { recallSummary } from '@/data/summaryCache';
import { space, useTheme } from '@/theme/theme';
import { HarderOffer } from '@/ui/HarderOffer';
import { Button, Card, Row, Screen, Text } from '@/ui/primitives';

const unitText = (u: string) => (u === 'seconds' ? 's' : u === 'reps' ? 'rép.' : u);

export default function SummaryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const summary = recallSummary(id);
  const { data } = useLoad(
    (d) =>
      d.getFirstAsync<{ routine_name: string; started_at: string; ended_at: string | null; xp_earned: number; sets: number }>(
        'select routine_name, started_at, ended_at, xp_earned, (select count(*) from set_logs where workout_session_id = w.id) as sets from workout_sessions w where id = ?',
        id,
      ),
    [id],
  );
  const minutes = data?.ended_at ? Math.max(1, Math.round((Date.parse(data.ended_at) - Date.parse(data.started_at)) / 60000)) : null;

  return (
    <Screen edges={['bottom']}>
      <Card tone="accent" style={{ alignItems: 'center', paddingVertical: space[6] }}>
        <Text variant="sm" color="accentStrong">
          Séance terminée
        </Text>
        <Text variant="2xl" center>
          {data?.routine_name ?? ''}
        </Text>
        <Text color="textMuted">
          {data?.sets ?? 0} séries{minutes ? ` · ${minutes} min` : ''} · +{data?.xp_earned ?? summary?.xp ?? 0} XP
        </Text>
      </Card>

      {summary?.unlocks.map((u) => (
        <Card key={`${u.trackName}${u.tier}`}>
          <Row>
            <Trophy color={colors.success} size={22} />
            <View style={{ flex: 1 }}>
              <Text weight="700">
                Palier {u.tier} débloqué · {u.trackName}
              </Text>
              <Text color="textMuted">{u.tierName}</Text>
            </View>
          </Row>
        </Card>
      ))}

      {summary?.mastered.map((m) => <HarderOffer key={m.exerciseId} exerciseId={m.exerciseId} name={m.name} />)}

      {summary?.prs.length ? (
        <Card>
          <Text weight="700">Records battus</Text>
          {summary.prs.map((p, i) => (
            <Text key={i} color="textMuted">
              {p.name} : {p.value} {unitText(p.unit)}
            </Text>
          ))}
        </Card>
      ) : null}

      {summary?.progressed.length ? (
        <Card>
          <Row>
            <TrendingUp color={colors.accent} size={20} />
            <Text weight="700">Objectifs ajustés pour la prochaine fois</Text>
          </Row>
          {summary.progressed.map((p, i) => (
            <Text key={i} color="textMuted">
              {p.name} : {p.from} → {p.to} {unitText(p.unit)}
            </Text>
          ))}
        </Card>
      ) : null}

      {summary?.atTop.length ? (
        <Card>
          <Text weight="700">Haut de la fourchette atteint</Text>
          {summary.atTop.map((a, i) => (
            <Text key={i} color="textMuted">
              {a.name} : encore une séance à {a.target} {unitText(a.unit)}{' '}
              {a.weighted ? 'pour passer à la charge suivante.' : 'pour le maîtriser et débloquer la suite.'}
            </Text>
          ))}
        </Card>
      ) : null}

      {summary && !summary.progressed.length && !summary.mastered.length && !summary.atTop.length ? (
        <Card>
          <Text color="textMuted">Objectifs inchangés : il faut réussir toutes les séries pour monter d’un cran.</Text>
        </Card>
      ) : null}

      <Button label="Retour à l’accueil" size="lg" onPress={() => router.replace('/')} />
    </Screen>
  );
}
