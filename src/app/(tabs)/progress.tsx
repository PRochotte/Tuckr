import { Trophy } from 'lucide-react-native';
import { View } from 'react-native';

import { useLoad } from '@/data/hooks';
import { levelForXp } from '@/data/util';
import { history, personalRecords } from '@/data/workouts';
import { space, useTheme } from '@/theme/theme';
import { Card, EmptyState, ProgressBar, Row, Screen, SectionTitle, Text } from '@/ui/primitives';

export default function Progress() {
  const { colors } = useTheme();
  const { data } = useLoad(async (d) => ({
    history: await history(d, 30),
    prs: await personalRecords(d),
    xp: (await d.getFirstAsync<{ xp: number }>('select xp from profile where id = 1'))?.xp ?? 0,
    qualities: await d.getFirstAsync<{ s: number; f: number; c: number; b: number }>(
      `select coalesce(avg(e.score_strength),0) as s, coalesce(avg(e.score_flexibility),0) as f, coalesce(avg(e.score_cardio),0) as c, coalesce(avg(e.score_balance),0) as b
       from set_logs l join exercises e on e.id = l.exercise_id join workout_sessions w on w.id = l.workout_session_id
       where w.status = 'finished' and w.started_at >= date('now', '-28 day')`,
    ),
  }));
  const lvl = levelForXp(data?.xp ?? 0);
  const q = data?.qualities;

  return (
    <Screen>
      <Text variant="2xl" header>
        Progrès
      </Text>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text variant="lg">Niveau {lvl.level}</Text>
          <Text color="textMuted">{data?.xp ?? 0} XP</Text>
        </Row>
        <ProgressBar value={lvl.into / lvl.span} label={`${lvl.into} sur ${lvl.span} XP`} />
      </Card>

      <SectionTitle>Ce que tu as travaillé (4 semaines)</SectionTitle>
      <Card>
        {(
          [
            ['Force', q?.s ?? 0, 'qStrength'],
            ['Souplesse', q?.f ?? 0, 'qFlexibility'],
            ['Cardio', q?.c ?? 0, 'qCardio'],
            ['Équilibre', q?.b ?? 0, 'qBalance'],
          ] as const
        ).map(([label, v, color]) => (
          <View key={label} style={{ gap: 4 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text variant="sm">{label}</Text>
              <Text variant="sm" color="textMuted">
                {v.toFixed(1)}/10
              </Text>
            </Row>
            <ProgressBar value={v / 10} color={color} label={`${label} ${v.toFixed(1)} sur 10`} />
          </View>
        ))}
      </Card>

      <SectionTitle>Records</SectionTitle>
      {data && data.prs.length === 0 ? <EmptyState title="Pas encore de record" body="Termine une séance : tes meilleures séries apparaîtront ici." /> : null}
      {(data?.prs ?? []).slice(0, 15).map((p) => (
        <Row key={`${p.exercise_id}${p.metric}`} style={{ justifyContent: 'space-between', paddingVertical: space[1] }}>
          <Row>
            <Trophy color={colors.warning} size={16} />
            <Text>{p.name}</Text>
          </Row>
          <Text weight="700">
            {p.value} {p.metric === 'seconds' ? 's' : 'rép.'}
          </Text>
        </Row>
      ))}

      <SectionTitle>Historique</SectionTitle>
      {data && data.history.length === 0 ? <EmptyState title="Aucune séance terminée" /> : null}
      {(data?.history ?? []).map((h) => (
        <Card key={h.id}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text weight="600">{h.routine_name}</Text>
            <Text variant="sm" color="textMuted">
              +{h.xp_earned} XP
            </Text>
          </Row>
          <Text variant="sm" color="textMuted">
            {new Date(h.started_at).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })} · {h.sets} séries
          </Text>
        </Card>
      ))}
    </Screen>
  );
}
