import { router } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { View } from 'react-native';

import { useLoad } from '@/data/hooks';
import { treeSummaries } from '@/data/trees';
import { space, useTheme } from '@/theme/theme';
import { ExerciseFigure } from '@/ui/ExerciseFigure';
import { Card, ProgressBar, Row, Screen, Text } from '@/ui/primitives';
import { t } from '@/i18n';

export default function Trees() {
  const { colors } = useTheme();
  const { data } = useLoad(treeSummaries);
  return (
    <Screen edges={['bottom']}>
      <Text color="textMuted">{t('Chaque figure avec toutes ses étapes, du premier exercice à la version complète.', 'Each skill with all its steps, from the first exercise to the full version.')}</Text>
      {(data ?? []).map(({ tree, total, mastered, started }) => (
        <Card key={tree.slug} onPress={() => router.push({ pathname: '/tree/[slug]', params: { slug: tree.slug } })} accessibilityLabel={t(`${tree.name}, ${mastered} sur ${total} étapes maîtrisées`, `${tree.name}, ${mastered} of ${total} steps mastered`)}>
          <Row style={{ alignItems: 'center' }}>
            <ExerciseFigure exerciseId={tree.goal} size={64} />
            <View style={{ flex: 1, gap: space[1] }}>
              <Text weight="700">{tree.name}</Text>
              <ProgressBar value={total ? mastered / total : 0} label={t(`${mastered} sur ${total} étapes maîtrisées`, `${mastered} of ${total} steps mastered`)} />
              <Text variant="xs" color="textMuted">
                {mastered}/{total} {t('maîtrisées', 'mastered')}
                {started > mastered ? ` · ${started - mastered} ${t('en cours', 'in progress')}` : ''}
              </Text>
            </View>
            <ChevronRight color={colors.textMuted} size={20} />
          </Row>
        </Card>
      ))}
    </Screen>
  );
}
