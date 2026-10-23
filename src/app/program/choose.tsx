import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ChevronRight, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { addSlot } from '@/data/builder';
import { useDb, useLoad } from '@/data/hooks';
import { createRoutineFromTemplate, listRoutines, newRoutine, ROUTINE_TEMPLATES } from '@/data/routines';
import { WEEKDAY_LONG } from '@/data/util';
import { useTheme } from '@/theme/theme';
import { Button, Card, Row, Screen, SectionTitle, Text } from '@/ui/primitives';

// Picks the routine for one day of a program: an existing one, a new empty one, or a template.
export default function ChooseRoutine() {
  const { program, day } = useLocalSearchParams<{ program: string; day: string }>();
  const d = Number(day);
  const db = useDb();
  const { colors } = useTheme();
  const { data: routines } = useLoad(listRoutines);
  const [busy, setBusy] = useState(false);

  async function choose(routineId: string, thenEdit = false) {
    setBusy(true);
    try {
      await addSlot(db, program, d, routineId);
      if (thenEdit) router.replace(`/routine/${routineId}`);
      else router.back();
    } catch (e) {
      setBusy(false);
      Alert.alert('Erreur', (e as Error).message);
    }
  }

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: `Routine du ${WEEKDAY_LONG[d - 1]?.toLowerCase() ?? ''}` }} />
      <Button
        label="Nouvelle routine vide"
        icon={<Plus color={colors.onAccent} size={18} />}
        loading={busy}
        onPress={async () => choose(await newRoutine(db), true)}
      />

      {routines?.length ? <SectionTitle>Mes routines</SectionTitle> : null}
      {(routines ?? []).map((r) => (
        <Card key={r.id} onPress={() => !busy && choose(r.id)} accessibilityLabel={`Choisir ${r.name}`}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <Text weight="700">{r.name}</Text>
              <Text variant="sm" color="textMuted">
                {r.items} exercice{r.items > 1 ? 's' : ''}
                {r.est_minutes ? ` · ~${r.est_minutes} min` : ''}
              </Text>
            </View>
            <ChevronRight color={colors.textMuted} size={20} />
          </Row>
        </Card>
      ))}

      <SectionTitle>À partir d’un modèle</SectionTitle>
      <Text variant="sm" color="textMuted">
        Crée une nouvelle routine modifiable, adaptée à ton matériel.
      </Text>
      {ROUTINE_TEMPLATES.map((t) => (
        <Card
          key={t.key}
          accessibilityLabel={`Modèle ${t.name}`}
          onPress={async () => {
            if (busy) return;
            const { id } = await createRoutineFromTemplate(db, t.key);
            choose(id);
          }}>
          <Text weight="700">{t.name}</Text>
          <Text variant="sm" color="textMuted">
            {t.description} · {t.items.length} exercices
          </Text>
        </Card>
      ))}
    </Screen>
  );
}
