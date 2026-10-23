import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ArrowDown, ArrowUp } from 'lucide-react-native';
import { View } from 'react-native';

import { getExercise } from '@/data/exercises';
import { useLoad } from '@/data/hooks';
import { treesFor } from '@/data/trees';
import { useTheme } from '@/theme/theme';
import { ExerciseFigure } from '@/ui/ExerciseFigure';
import { Card, Chip, DifficultyMeter, ListRow, ProgressBar, qualityColor, Row, Screen, SectionTitle, Text } from '@/ui/primitives';

export default function ExerciseDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const { data, error } = useLoad((d) => getExercise(d, id), [id]);
  if (error || data === null) return <Screen>{error ? <Text color="danger">Exercice introuvable.</Text> : null}</Screen>;
  const { exercise: e, muscles, equipment, easier, harder, progress, record } = data;
  const cues: string[] = e.cues ? JSON.parse(e.cues) : [];
  const trees = treesFor(e.id);
  const scores: [string, number, keyof typeof qualityColor][] = [
    ['Force', e.score_strength, 'strength'],
    ['Souplesse', e.score_flexibility, 'flexibility'],
    ['Cardio', e.score_cardio, 'cardio'],
    ['Équilibre', e.score_balance, 'balance'],
  ];
  const groups = equipment.reduce<Record<number, string[]>>((acc, q) => ({ ...acc, [q.equipment_group]: [...(acc[q.equipment_group] ?? []), q.name] }), {});

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: e.name }} />
      <View style={{ alignItems: 'center' }}>
        <ExerciseFigure exerciseId={e.id} category={e.category} size={240} animate label={`Illustration : ${e.name}`} />
      </View>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text variant="xl" style={{ flex: 1 }}>
            {e.name}
          </Text>
          <DifficultyMeter value={e.difficulty} />
        </Row>
        {e.description ? <Text color="textMuted">{e.description}</Text> : null}
        {cues.map((c) => (
          <Text key={c}>• {c}</Text>
        ))}
        <Text variant="sm" color="textMuted">
          Muscles : {muscles.map((m) => m.name).join(', ') || '—'}
        </Text>
        <Text variant="sm" color="textMuted">
          Matériel : {Object.values(groups).map((alts) => alts.join(' ou ')).join(' + ') || 'aucun'}
        </Text>
      </Card>

      <Card>
        {scores.map(([label, v, cat]) => (
          <View key={label} style={{ gap: 4 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text variant="sm">{label}</Text>
              <Text variant="sm" color="textMuted">
                {v}/10
              </Text>
            </Row>
            <ProgressBar value={v / 10} color={qualityColor[cat]} label={`${label} ${v} sur 10`} />
          </View>
        ))}
      </Card>

      {progress || record != null ? (
        <Card>
          <Text weight="700">Ta progression</Text>
          {progress ? (
            <Text color="textMuted">
              Maîtrise {progress.mastery}/5{progress.next_target ? ` · prochain objectif ${progress.next_target} ${e.default_unit === 'seconds' ? 's' : 'rép.'}` : ''}
            </Text>
          ) : null}
          {record != null ? <Text color="textMuted">Record : {record} {e.default_unit === 'seconds' ? 's' : 'rép.'}</Text> : null}
        </Card>
      ) : null}

      <SectionTitle>Arbre de progression</SectionTitle>
      {trees.length ? (
        <Row wrap>
          {trees.map((t) => (
            <Chip key={t.slug} label={`Arbre complet : ${t.name}`} onPress={() => router.push({ pathname: '/tree/[slug]', params: { slug: t.slug } })} />
          ))}
        </Row>
      ) : null}
      {easier.map((x) => (
        <ListRow key={x.id} title={x.name} subtitle="Plus facile" leading={<ArrowDown color={colors.textMuted} size={20} />} onPress={() => router.push(`/exercise/${x.id}`)} />
      ))}
      <ListRow title={e.name} subtitle="Exercice actuel" leading={<View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 3, borderColor: colors.accent }} />} />
      {harder.map((x) => (
        <ListRow key={x.id} title={x.name} subtitle="Plus difficile" leading={<ArrowUp color={colors.accent} size={20} />} onPress={() => router.push(`/exercise/${x.id}`)} />
      ))}
      {!easier.length && !harder.length ? <Text color="textMuted">Pas de variante liée pour l’instant.</Text> : null}
    </Screen>
  );
}
