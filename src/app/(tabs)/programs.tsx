import { router } from 'expo-router';
import { ChevronRight, Plus } from 'lucide-react-native';
import { View } from 'react-native';

import { useLoad } from '@/data/hooks';
import { listJourneys } from '@/data/programs';
import { WEEKDAY_SHORT } from '@/data/util';
import { useTheme } from '@/theme/theme';
import { Button, Card, EmptyState, ProgressBar, Row, Screen, Text } from '@/ui/primitives';

const STATUS: Record<string, string> = { active: 'En cours', paused: 'En pause', draft: 'Brouillon', done: 'Terminé', archived: 'Archivé' };

export default function Programs() {
  const { colors } = useTheme();
  const { data } = useLoad(listJourneys);
  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text variant="2xl" header>
          Programmes
        </Text>
        <Button label="Nouveau" size="sm" onPress={() => router.push('/program/new')} icon={<Plus color={colors.onAccent} size={18} />} />
      </Row>
      {data && data.length === 0 ? (
        <EmptyState title="Aucun programme" body="Génère un programme à partir de tes paliers ou construis le tien." action={<Button label="Créer un programme" onPress={() => router.push('/program/new')} />} />
      ) : null}
      {(data ?? []).map((j) => {
        const days: number[] = j.weekdays ? JSON.parse(j.weekdays) : [];
        return (
          <Card key={j.id} selected={j.status === 'active'} onPress={() => router.push(`/program/${j.id}`)} accessibilityLabel={`${j.name}, ${STATUS[j.status]}`}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <Text variant="xs" color={j.status === 'active' ? 'accentStrong' : 'textMuted'}>
                  {STATUS[j.status]} · {j.source === 'generated' ? 'Généré' : j.source === 'custom' ? 'Personnalisé' : 'Importé'}
                </Text>
                <Text variant="lg">{j.name}</Text>
              </View>
              <ChevronRight color={colors.textMuted} size={20} />
            </Row>
            <Text variant="sm" color="textMuted">
              {days.map((d) => WEEKDAY_SHORT[d - 1]).join(' · ')} · {j.session_minutes ?? '?'} min · {j.duration_weeks ?? '∞'} semaines · {j.routines} routine{j.routines > 1 ? 's' : ''}
            </Text>
            <ProgressBar value={j.planned ? j.done / j.planned : 0} label={`${j.done} séances faites sur ${j.planned}`} />
            <Text variant="xs" color="textMuted">
              {j.done}/{j.planned} séances
            </Text>
          </Card>
        );
      })}
    </Screen>
  );
}
