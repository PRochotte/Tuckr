// Development only: every exercise illustration (start and end position) on one page, to check the poses by eye.
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { space, useTheme } from '@/theme/theme';
import { ExerciseFigure } from '@/ui/ExerciseFigure';
import { FIGURES } from '@/ui/figures/poses';
import { Chip, Row, Text } from '@/ui/primitives';
import { t } from '@/i18n';

export default function FigureGallery() {
  const { colors } = useTheme();
  const [moving, setMoving] = useState(false);
  // ?only=slug,slug shows just those, bigger
  const { only } = useLocalSearchParams<{ only?: string }>();
  const slugs = only ? only.split(',') : Object.keys(FIGURES);
  const size = only ? 180 : 88;
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: space[2], gap: space[2] }}>
      <Stack.Screen options={{ title: t('Illustrations', 'Illustrations') }} />
      <Chip label={t('Animer', 'Animate')} selected={moving} onPress={() => setMoving(!moving)} />
      <Row wrap gap={2}>
        {slugs.filter((s) => FIGURES[s]).map((slug) => (
          <View key={slug} style={{ gap: 2 }}>
            <Row gap={1}>
              <ExerciseFigure exerciseId={slug} size={size} still="a" animate={moving} />
              {FIGURES[slug].b ? <ExerciseFigure exerciseId={slug} size={size} /> : null}
            </Row>
            <Text variant="xs" color="textMuted" numberOfLines={1}>
              {slug}
            </Text>
          </View>
        ))}
      </Row>
    </ScrollView>
  );
}
