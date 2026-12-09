import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ArrowDown, ArrowUp } from 'lucide-react-native';
import { View } from 'react-native';

import { getExercise } from '@/data/exercises';
import { useLoad } from '@/data/hooks';
import { treesFor } from '@/data/trees';
import { useTheme } from '@/theme/theme';
import { ExerciseFigure } from '@/ui/ExerciseFigure';
import { ExerciseVideos } from '@/ui/ExerciseVideos';
import { Card, Chip, DifficultyMeter, ListRow, ProgressBar, qualityColor, Row, Screen, SectionTitle, Text } from '@/ui/primitives';
import { t } from '@/i18n';

export default function ExerciseDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const { data, error } = useLoad((d) => getExercise(d, id), [id]);
  if (error || data === null) return <Screen>{error ? <Text color="danger">{t('Exercice introuvable.', 'Exercise not found.')}</Text> : null}</Screen>;
  const { exercise: e, muscles, equipment, easier, harder, progress, record } = data;
  const cues: string[] = e.cues ? JSON.parse(e.cues) : [];
  const trees = treesFor(e.id);
  const scores: [string, number, keyof typeof qualityColor][] = [
    [t('Force', 'Strength'), e.score_strength, 'strength'],
    [t('Souplesse', 'Flexibility'), e.score_flexibility, 'flexibility'],
    ['Cardio', e.score_cardio, 'cardio'],
    [t('Équilibre', 'Balance'), e.score_balance, 'balance'],
  ];
  const groups = equipment.reduce<Record<number, string[]>>((acc, q) => ({ ...acc, [q.equipment_group]: [...(acc[q.equipment_group] ?? []), q.name] }), {});

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: e.name }} />
      <View style={{ alignItems: 'center' }}>
        <ExerciseFigure exerciseId={e.id} category={e.category} size={240} animate label={`${t('Illustration', 'Illustration')} : ${e.name}`} />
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
          {t('Muscles', 'Muscles')} : {muscles.map((m) => m.name).join(', ') || '—'}
        </Text>
        <Text variant="sm" color="textMuted">
          {t('Matériel', 'Equipment')} : {Object.values(groups).map((alts) => alts.join(t(' ou ', ' or '))).join(' + ') || t('aucun', 'none')}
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
            <ProgressBar value={v / 10} color={qualityColor[cat]} label={t(`${label} ${v} sur 10`, `${label} ${v} out of 10`)} />
          </View>
        ))}
      </Card>

      {progress || record != null ? (
        <Card>
          <Text weight="700">{t('Ta progression', 'Your progress')}</Text>
          {progress ? (
            <Text color="textMuted">
              {t('Maîtrise', 'Mastery')} {progress.mastery}/5
              {progress.next_target ? ` · ${t('prochain objectif', 'next target')} ${progress.next_target} ${e.default_unit === 'seconds' ? 's' : t('rép.', 'reps')}${progress.next_bumped > 0 ? (progress.next_bumped === 1 ? t(', +1 cran sur la 1re série', ', +1 step on set 1') : t(`, +1 cran sur les ${progress.next_bumped} premières séries`, `, +1 step on the first ${progress.next_bumped} sets`)) : ''}` : ''}
            </Text>
          ) : null}
          {record != null ? <Text color="textMuted">
              Record : {record} {e.default_unit === 'seconds' ? 's' : t('rép.', 'reps')}
            </Text> : null}
        </Card>
      ) : null}

      <ExerciseVideos exerciseId={e.id} name={e.name} />

      <SectionTitle>{t('Arbre de progression', 'Progression tree')}</SectionTitle>
      {trees.length ? (
        <Row wrap>
          {trees.map((tree) => (
            <Chip
              key={tree.slug}
              label={`${t('Arbre complet', 'Full tree')} : ${tree.name}`}
              onPress={() => router.push({ pathname: '/tree/[slug]', params: { slug: tree.slug } })}
            />
          ))}
        </Row>
      ) : null}
      {easier.map((x) => (
        <ListRow key={x.id} title={x.name} subtitle={t('Plus facile', 'Easier')} leading={<ArrowDown color={colors.textMuted} size={20} />} onPress={() => router.push(`/exercise/${x.id}`)} />
      ))}
      <ListRow title={e.name} subtitle={t('Exercice actuel', 'Current exercise')} leading={<View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 3, borderColor: colors.accent }} />} />
      {harder.map((x) => (
        <ListRow key={x.id} title={x.name} subtitle={t('Plus difficile', 'Harder')} leading={<ArrowUp color={colors.accent} size={20} />} onPress={() => router.push(`/exercise/${x.id}`)} />
      ))}
      {!easier.length && !harder.length ? <Text color="textMuted">{t('Pas de variante liée pour l’instant.', 'No linked variation yet.')}</Text> : null}
    </Screen>
  );
}
