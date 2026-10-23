import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { View } from 'react-native';

import { useLoad } from '@/data/hooks';
import { treeSummaries } from '@/data/trees';
import { space, useTheme } from '@/theme/theme';
import { ExerciseFigure } from '@/ui/ExerciseFigure';
import { Card, ProgressBar, Row, Screen, Text } from '@/ui/primitives';

export default function Trees() {
  const { colors } = useTheme();
  const { data } = useLoad(treeSummaries);
  return (
    <Screen edges={['bottom']}>
      <Text color="textMuted">Chaque figure avec toutes ses étapes, du premier exercice à la version complète.</Text>
      {(data ?? []).map(({ tree, total, mastered, started }) => (
        <Card key={tree.slug} onPress={() => router.push({ pathname: '/tree/[slug]', params: { slug: tree.slug } })} accessibilityLabel={`${tree.name}, ${mastered} sur ${total} étapes maîtrisées`}>
          <Row style={{ alignItems: 'center' }}>
            <ExerciseFigure exerciseId={tree.goal} size={64} />
            <View style={{ flex: 1, gap: space[1] }}>
              <Text weight="700">{tree.name}</Text>
              <ProgressBar value={total ? mastered / total : 0} label={`${mastered} sur ${total} étapes maîtrisées`} />
              <Text variant="xs" color="textMuted">
                {mastered}/{total} maîtrisées{started > mastered ? ` · ${started - mastered} en cours` : ''}
              </Text>
            </View>
            <ChevronRight color={colors.textMuted} size={20} />
          </Row>
        </Card>
      ))}
    </Screen>
  );
}
