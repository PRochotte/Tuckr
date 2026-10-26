import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ChevronDown, ChevronUp, Copy, Play, Plus, Sparkles, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Platform, Pressable, View } from 'react-native';

import { useDb, useLoad } from '@/data/hooks';
import { getRoutineWithItems } from '@/data/programs';
import { deleteItem, deleteRoutine, duplicateRoutine, formatHint, formatName, generatePhase, itemSummary, moveItem, phaseHint, phaseLabel, renameRoutine, setRoutineFormat, SUPERSET_LABELS } from '@/data/routines';
import { PHASES, type RoutineFormat } from '@/data/types';
import { startWorkout } from '@/data/workouts';
import { radius, space, useTheme } from '@/theme/theme';
import { Button, Card, Chip, EmptyState, Field, IconButton, NumberField, qualityColor, Row, Screen, SectionTitle, Text } from '@/ui/primitives';
import { t } from '@/i18n';

function confirm(title: string, body: string, ok: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${body}`));
  return new Promise((resolve) =>
    Alert.alert(title, body, [
      { text: t('Annuler', 'Cancel'), style: 'cancel', onPress: () => resolve(false) },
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
      <Field
        label={t('Nom de la routine', 'Routine name')}
        value={shownName}
        onChangeText={setName}
        error={shownName.trim() ? undefined : t('Le nom ne peut pas être vide', 'The name cannot be empty')}
      />
      {name != null && name !== r.name ? <Button label={t('Enregistrer le nom', 'Save the name')} size="sm" variant="secondary" onPress={saveName} /> : null}
      <Text variant="sm" color="textMuted">
        {items.length} {t('exercice', 'exercise')}{items.length > 1 ? 's' : ''}
        {r.est_minutes ? t(` · environ ${r.est_minutes} min`, ` · about ${r.est_minutes} min`) : ''}
      </Text>

      <Card>
        <Text weight="600">{t('Format', 'Format')}</Text>
        <Row wrap gap={1}>
          {(['sets', 'emom', 'amrap', 'pyramid'] as RoutineFormat[]).map((f) => (
            <Chip
              key={f}
              label={formatName(f)}
              selected={(r.format ?? 'sets') === f}
              onPress={async () => {
                await setRoutineFormat(db, id, f, r.format_minutes);
                reload();
              }}
            />
          ))}
        </Row>
        <Text variant="sm" color="textMuted">
          {formatHint(r.format ?? 'sets')}
        </Text>
        {r.format === 'emom' || r.format === 'amrap' ? (
          <NumberField
            label={t('Durée', 'Length')}
            value={r.format_minutes ?? 10}
            onChange={async (v) => {
              await setRoutineFormat(db, id, r.format, v);
              reload();
            }}
            step={1}
            max={60}
            unit="min"
          />
        ) : null}
      </Card>

      {!items.length ? (
        <EmptyState
          title={t('Routine vide', 'Empty routine')}
          body={t('Ajoute des exercices, puis règle les séries, répétitions et repos de chacun.', 'Add exercises, then set the sets, reps and rest of each.')}
        />
      ) : null}

      {PHASES.map((phase) => {
        const list = items.filter((x) => (x.phase ?? 'strength') === phase);
        const gen = phase === 'warmup' || phase === 'cooldown' ? phase : null;
        const hasWork = items.some((x) => x.phase === 'skill' || x.phase === 'strength');
        return (
          <View key={phase} style={{ gap: space[2] }}>
            <SectionTitle
              action={
                <Button
                  label={t('Ajouter', 'Add')}
                  size="sm"
                  variant="ghost"
                  icon={<Plus color={colors.accent} size={16} />}
                  onPress={() => router.push(`/routine/pick?routine=${id}&phase=${phase}`)}
                />
              }>
              {phaseLabel(phase)}
            </SectionTitle>
            {!list.length ? (
              <Text variant="sm" color="textMuted">
                {phaseHint(phase)}
              </Text>
            ) : null}
            {gen && !list.length && hasWork ? (
              <Button
                label={gen === 'warmup' ? t('Générer un échauffement', 'Generate a warm-up') : t('Générer un retour au calme', 'Generate a cool-down')}
                size="sm"
                variant="secondary"
                icon={<Sparkles color={colors.text} size={16} />}
                onPress={async () => {
                  const n = await generatePhase(db, id, gen);
                  if (!n) notify(t('Rien à ajouter : les exercices adaptés sont déjà dans la routine.', 'Nothing to add: the matching exercises are already in the routine.'));
                  reload();
                }}
              />
            ) : null}
            {list.map((it, k) => {
              const prev = list[k - 1];
              const next = list[k + 1];
              const inSuperset = it.superset_group != null && (prev?.superset_group === it.superset_group || next?.superset_group === it.superset_group);
              return (
          <Card key={it.id} style={inSuperset ? { borderLeftWidth: 4, borderLeftColor: colors.accent } : undefined}>
            <Row style={{ alignItems: 'flex-start' }}>
              <View style={{ width: 4, alignSelf: 'stretch', borderRadius: radius.pill, backgroundColor: colors[qualityColor[it.category]] }} />
              {/* only the text opens the settings: the move/delete buttons stay siblings, never nested */}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${it.exercise_name}, ${itemSummary(it)}. ${t('Modifier les réglages', 'Edit the settings')}`}
                onPress={() => router.push(`/routine/item/${it.id}`)}
                style={({ pressed }) => ({ flex: 1, gap: 2, opacity: pressed ? 0.7 : 1 })}>
                {inSuperset ? (
                  <Text variant="xs" color="accentStrong">
                    Superset {SUPERSET_LABELS[it.superset_group!] ?? it.superset_group}
                  </Text>
                ) : null}
                <Text weight="700">
                  {it.exercise_name}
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
                  {t('Régler', 'Settings')}
                </Text>
              </Pressable>
              <View>
                <IconButton
                  label={t('Monter', 'Move up')}
                  icon={<ChevronUp color={k === 0 ? colors.border : colors.textMuted} size={20} />}
                  onPress={async () => {
                    if (k === 0) return;
                    await moveItem(db, it.id, -1);
                    reload();
                  }}
                />
                <IconButton
                  label={t('Descendre', 'Move down')}
                  icon={<ChevronDown color={k === list.length - 1 ? colors.border : colors.textMuted} size={20} />}
                  onPress={async () => {
                    if (k === list.length - 1) return;
                    await moveItem(db, it.id, 1);
                    reload();
                  }}
                />
              </View>
              <IconButton
                label={`${t('Retirer', 'Remove')} ${it.exercise_name}`}
                icon={<Trash2 color={colors.textMuted} size={18} />}
                onPress={async () => {
                  if (!(await confirm(t('Retirer l’exercice ?', 'Remove the exercise?'), it.exercise_name, t('Retirer', 'Remove')))) return;
                  await deleteItem(db, it.id);
                  reload();
                }}
              />
            </Row>
          </Card>
              );
            })}
          </View>
        );
      })}

      {items.length ? (
        <Button
          label={t('Faire cette routine maintenant', 'Do this routine now')}
          variant="secondary"
          icon={<Play color={colors.text} size={18} />}
          onPress={async () => router.push(`/workout/${await startWorkout(db, { routineId: id })}`)}
        />
      ) : null}

      <Row style={{ marginTop: space[4] }}>
        <Button
          label={t('Dupliquer', 'Duplicate')}
          variant="ghost"
          size="sm"
          icon={<Copy color={colors.accent} size={16} />}
          onPress={async () => router.replace(`/routine/${await duplicateRoutine(db, id)}`)}
        />
        <Button
          label={t('Supprimer la routine', 'Delete the routine')}
          variant="ghost"
          size="sm"
          icon={<Trash2 color={colors.accent} size={16} />}
          onPress={async () => {
            if (!(await confirm(t('Supprimer la routine ?', 'Delete the routine?'), t('Ton historique de séances est conservé.', 'Your workout history is kept.'), t('Supprimer', 'Delete')))) return;
            try {
              const res = await deleteRoutine(db, id);
              if (res === 'archived') notify(t('Routine archivée : elle a déjà des séances planifiées dans ton historique.', 'Routine archived: it already has planned sessions in your history.'));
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
