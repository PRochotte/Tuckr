import { router, type Href } from 'expo-router';
import { Sparkles, Trophy, TriangleAlert, X } from 'lucide-react-native';
import { View } from 'react-native';

import { setMessageStatus } from '@/coach/engine';
import { useDb } from '@/data/hooks';
import { easeStalled } from '@/data/workouts';
import type { CoachMessage } from '@/data/types';
import { space, useTheme } from '@/theme/theme';
import { HarderOffer } from './HarderOffer';
import { Button, Card, IconButton, Row, Text } from './primitives';
import { t } from '@/i18n';

export function CoachCard({ message, onChange }: { message: CoachMessage; onChange?: () => void }) {
  const db = useDb();
  const { colors } = useTheme();
  const action = message.action ? (JSON.parse(message.action) as { label: string; route: string; offer?: string; stall?: string }) : null;
  const Icon = message.kind === 'warning' ? TriangleAlert : message.kind === 'unlock' || message.kind === 'congrats' ? Trophy : Sparkles;
  const iconColor = message.kind === 'warning' ? colors.warning : message.kind === 'tip' || message.kind === 'checkin' ? colors.accent : colors.success;

  return (
    <Card tone={message.status === 'new' ? 'accent' : 'default'}>
      <Row style={{ alignItems: 'flex-start' }}>
        <Icon color={iconColor} size={22} />
        <View style={{ flex: 1, gap: space[1] }}>
          <Text variant="xs" color="textMuted">
            {t('Coach', 'Coach')}
          </Text>
          <Text weight="700">{message.title}</Text>
          <Text color="textMuted">{message.body}</Text>
        </View>
        <IconButton
          label={t('Masquer ce conseil', 'Hide this tip')}
          icon={<X color={colors.textMuted} size={20} />}
          onPress={async () => {
            await setMessageStatus(db, message.id, 'dismissed');
            onChange?.();
          }}
        />
      </Row>
      {/* once answered (accepted or declined) the message stays as a plain note */}
      {action?.offer && message.status === 'new' ? (
        <HarderOffer bare exerciseId={action.offer} name={message.title.replace(/ ?: (maîtrisé|mastered)$/, '')} />
      ) : action?.stall && message.status === 'new' ? (
        <Row wrap>
          <Button
            label={t('Séance plus légère', 'Lighter session')}
            size="sm"
            onPress={async () => {
              await easeStalled(db, action.stall!);
              onChange?.();
            }}
          />
          <Button
            label={action.label}
            size="sm"
            variant="secondary"
            onPress={async () => {
              await setMessageStatus(db, message.id, 'read');
              router.push(action.route as Href);
            }}
          />
        </Row>
      ) : action ? (
        <Button
          label={action.label}
          size="sm"
          variant="secondary"
          onPress={async () => {
            await setMessageStatus(db, message.id, 'read');
            router.push(action.route as Href);
          }}
        />
      ) : null}
    </Card>
  );
}
