import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ChevronDown, ChevronUp, Copy, Play, Plus, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Platform, Pressable, View } from 'react-native';

import { useDb, useLoad } from '@/data/hooks';
import { getRoutineWithItems } from '@/data/programs';
import { deleteItem, deleteRoutine, duplicateRoutine, itemSummary, moveItem, renameRoutine, SUPERSET_LABELS } from '@/data/routines';
import { startWorkout } from '@/data/workouts';
import { radius, space, useTheme } from '@/theme/theme';
import { Button, Card, EmptyState, Field, IconButton, qualityColor, Row, Screen, Text } from '@/ui/primitives';

function confirm(title: string, body: string, ok: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${body}`));
  return new Promise((resolve) =>
    Alert.alert(title, body, [
      { text: 'Annuler', style: 'cancel', onPress: () => resolve(false) },
      { text: ok, style: 'destructive', onPress: () => resolve(true) },
    ]),
  );
}

function notify(msg: string) {
  if (Platform.OS === 'web') window.alert(msg);
  else Alert.alert('', msg);
}

export default function RoutineEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDb();
  const { colors } = useTheme();
  const { data, reload } = useLoad((d) => getRoutineWithItems(d, id), [id]);
  const [name, setName] = useState<string | null>(null);
  const r = data?.routine;
  if (!r) return <Screen>{null}</Screen>;
  const items = data?.items ?? [];
  const shownName = name ?? r.name;

  async function saveName() {
    if (name == null || name === r!.name) return;
    try {
      await renameRoutine(db, id, name, r!.description);
      reload();
    } catch (e) {
      notify((e as Error).message);
      setName(null);
    }
  }

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: shownName || 'Routine' }} />
      <Field label="Nom de la routine" value={shownName} onChangeText={setName} error={shownName.trim() ? undefined : 'Le nom ne peut pas être vide'} />
      {name != null && name !== r.name ? <Button label="Enregistrer le nom" size="sm" variant="secondary" onPress={saveName} /> : null}
      <Text variant="sm" color="textMuted">
        {items.length} exercice{items.length > 1 ? 's' : ''}
        {r.est_minutes ? ` · environ ${r.est_minutes} min` : ''}
      </Text>

      {!items.length ? (
        <EmptyState title="Routine vide" body="Ajoute des exercices, puis règle les séries, répétitions et repos de chacun." />
      ) : null}

      {items.map((it, i) => {
        const prev = items[i - 1];
        const next = items[i + 1];
        const inSuperset = it.superset_group != null && (prev?.superset_group === it.superset_group || next?.superset_group === it.superset_group);
        return (
          <Card key={it.id} style={inSuperset ? { borderLeftWidth: 4, borderLeftColor: colors.accent } : undefined}>
            <Row style={{ alignItems: 'flex-start' }}>
              <View style={{ width: 4, alignSelf: 'stretch', borderRadius: radius.pill, backgroundColor: colors[qualityColor[it.category]] }} />
              {/* only the text opens the settings: the move/delete buttons stay siblings, never nested */}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${it.exercise_name}, ${itemSummary(it)}. Modifier les réglages`}
                onPress={() => router.push(`/routine/item/${it.id}`)}
                style={({ pressed }) => ({ flex: 1, gap: 2, opacity: pressed ? 0.7 : 1 })}>
                {inSuperset ? (
                  <Text variant="xs" color="accentStrong">
                    Superset {SUPERSET_LABELS[it.superset_group!] ?? it.superset_group}
                  </Text>
                ) : null}
                <Text weight="700">
                  {i + 1}. {it.exercise_name}
                </Text>
                <Text variant="sm" color="textMuted">
                  {itemSummary(it)}
                </Text>
                {it.notes ? (
                  <Text variant="xs" color="textMuted">
                    {it.notes}
                  </Text>
                ) : null}
                <Text variant="xs" color="accent" weight="600">
                  Régler
                </Text>
              </Pressable>
              <View>
                <IconButton
                  label="Monter"
                  icon={<ChevronUp color={i === 0 ? colors.border : colors.textMuted} size={20} />}
                  onPress={async () => {
                    if (i === 0) return;
                    await moveItem(db, it.id, -1);
                    reload();
                  }}
                />
                <IconButton
                  label="Descendre"
                  icon={<ChevronDown color={i === items.length - 1 ? colors.border : colors.textMuted} size={20} />}
                  onPress={async () => {
                    if (i === items.length - 1) return;
                    await moveItem(db, it.id, 1);
                    reload();
                  }}
                />
              </View>
              <IconButton
                label={`Retirer ${it.exercise_name}`}
                icon={<Trash2 color={colors.textMuted} size={18} />}
                onPress={async () => {
                  if (!(await confirm('Retirer l’exercice ?', it.exercise_name, 'Retirer'))) return;
                  await deleteItem(db, it.id);
                  reload();
                }}
              />
            </Row>
          </Card>
        );
      })}

      <Button label="Ajouter un exercice" icon={<Plus color={colors.onAccent} size={18} />} onPress={() => router.push(`/routine/pick?routine=${id}`)} />
      {items.length ? (
        <Button
          label="Faire cette routine maintenant"
          variant="secondary"
          icon={<Play color={colors.text} size={18} />}
          onPress={async () => router.push(`/workout/${await startWorkout(db, { routineId: id })}`)}
        />
      ) : null}

      <Row style={{ marginTop: space[4] }}>
        <Button
          label="Dupliquer"
          variant="ghost"
          size="sm"
          icon={<Copy color={colors.accent} size={16} />}
          onPress={async () => router.replace(`/routine/${await duplicateRoutine(db, id)}`)}
        />
        <Button
          label="Supprimer la routine"
          variant="ghost"
          size="sm"
          icon={<Trash2 color={colors.accent} size={16} />}
          onPress={async () => {
            if (!(await confirm('Supprimer la routine ?', 'Ton historique de séances est conservé.', 'Supprimer'))) return;
            try {
              const res = await deleteRoutine(db, id);
              if (res === 'archived') notify('Routine archivée : elle a déjà des séances planifiées dans ton historique.');
              router.back();
            } catch (e) {
              notify((e as Error).message);
            }
          }}
        />
      </Row>
    </Screen>
  );
}
