import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Check, Plus, Search } from 'lucide-react-native';
import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { searchExercises } from '@/data/exercises';
import { useDb, useLoad } from '@/data/hooks';
import { availableAt } from '@/data/programs';
import { addItem } from '@/data/routines';
import { addToWorkout, replaceInWorkout } from '@/data/workouts';
import { PHASES, type Exercise, type Phase } from '@/data/types';
import { radius, space, useTheme } from '@/theme/theme';
import { ExerciseFigure } from '@/ui/ExerciseFigure';
import { Button, Chip, DifficultyMeter, EmptyState, ListRow, Row, Screen, SectionTitle, Text } from '@/ui/primitives';
import { t } from '@/i18n';

const categories = (): { value: Exercise['category'] | null; label: string }[] => [
  { value: null, label: t('Tout', 'All') },
  { value: 'strength', label: t('Force', 'Strength') },
  { value: 'flexibility', label: t('Souplesse', 'Flexibility') },
  { value: 'balance', label: t('Équilibre', 'Balance') },
  { value: 'cardio', label: t('Cardio', 'Cardio') },
  { value: 'skill', label: t('Figures', 'Skills') },
];

// Adds exercises to a routine (stays open so several can be added in a row), or, with `session`,
// adds one to a workout in progress or replaces one (`replace` = plan item, `exercise` = its exercise).
export default function PickExercise() {
  const { routine, phase: phaseParam, session, replace, exercise } = useLocalSearchParams<{ routine?: string; phase?: string; session?: string; replace?: string; exercise?: string }>();
  const phase: Phase = PHASES.includes(phaseParam as Phase) ? (phaseParam as Phase) : 'strength';
  const CATEGORIES = categories();
  const db = useDb();
  const { colors } = useTheme();
  const [text, setText] = useState('');
  const [category, setCategory] = useState<Exercise['category'] | null>(replace ? null : phase === 'warmup' || phase === 'cooldown' ? 'flexibility' : phase === 'skill' ? 'skill' : null);
  const [onlyMine, setOnlyMine] = useState(true);
  const [added, setAdded] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const { data } = useLoad(
    async (d) => {
      const loc = onlyMine ? await d.getFirstAsync<{ id: string }>('select id from locations where is_default = 1') : null;
      const list = await searchExercises(d, { text, category, atLocation: loc?.id ?? null });
      // say how many the equipment filter hides, or a missing exercise looks absent from the catalogue
      const hidden = loc ? (await searchExercises(d, { text, category, atLocation: null })).length - list.length : 0;
      // replacing: the easier and harder variations first (two steps each way in the skill tree)
      let variants: Exercise[] = [];
      if (exercise && !text.trim()) {
        const links = await d.getAllAsync<{ easier_id: string; harder_id: string }>('select easier_id, harder_id from exercise_progressions');
        const near = new Set<string>();
        let frontier = [exercise];
        for (let step = 0; step < 2; step++) {
          frontier = frontier.flatMap((f) => links.flatMap((l) => (l.harder_id === f ? [l.easier_id] : l.easier_id === f ? [l.harder_id] : [])));
          frontier.forEach((f) => f !== exercise && near.add(f));
        }
        const ok = loc ? await availableAt(d, loc.id) : null;
        const ids = [...near].filter((x) => !ok || ok.has(x));
        variants = ids.length
          ? await d.getAllAsync<Exercise>(`select * from exercises where id in (${ids.map(() => '?').join(',')}) order by difficulty`, ...ids)
          : [];
      }
      return { list: list.filter((e) => e.id !== exercise && !variants.some((v) => v.id === e.id)), hidden, variants };
    },
    [text, category, onlyMine, exercise],
  );

  async function pick(e: Exercise) {
    try {
      if (session && replace) await replaceInWorkout(db, session, replace, e.id);
      else if (session) await addToWorkout(db, session, e.id, phase);
      else await addItem(db, routine!, e.id, phase);
      // in a workout one change at a time: back to the player
      if (session) return router.back();
      setAdded([...added, e.id]);
      setMessage(null);
    } catch (err) {
      setMessage((err as Error).message);
    }
  }

  const row = (e: Exercise) => {
    const n = added.filter((x) => x === e.id).length;
    return (
      <ListRow
        key={e.id}
        title={e.name}
        subtitle={`${CATEGORIES.find((c) => c.value === e.category)?.label ?? ''} · ${e.default_unit === 'seconds' ? t('en secondes', 'in seconds') : t('en répétitions', 'in reps')}`}
        leading={<ExerciseFigure exerciseId={e.id} category={e.category} size={52} />}
        trailing={
          <Row>
            <DifficultyMeter value={e.difficulty} />
            {n ? <Check color={colors.success} size={20} /> : <Plus color={colors.accent} size={20} />}
          </Row>
        }
        onPress={() => pick(e)}
      />
    );
  };

  return (
    <Screen edges={['bottom']}>
      {replace ? <Stack.Screen options={{ title: t('Remplacer l’exercice', 'Replace the exercise') }} /> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], borderWidth: 1, borderColor: colors.borderInput, borderRadius: radius.md, paddingHorizontal: space[3], backgroundColor: colors.surface }}>
        <Search color={colors.textMuted} size={20} />
        <TextInput
          accessibilityLabel={t('Rechercher un exercice', 'Search exercises')}
          placeholder={t('Rechercher un exercice', 'Search exercises')}
          placeholderTextColor={colors.textMuted}
          value={text}
          onChangeText={setText}
          autoFocus
          style={{ flex: 1, minHeight: 48, color: colors.text, fontSize: 16 }}
        />
      </View>
      <Row wrap>
        {CATEGORIES.map((c) => (
          <Chip key={c.label} label={c.label} selected={category === c.value} onPress={() => setCategory(c.value)} />
        ))}
        <Chip label={t('Avec mon matériel', 'With my equipment')} selected={onlyMine} onPress={() => setOnlyMine(!onlyMine)} />
      </Row>
      {added.length ? (
        <Row style={{ justifyContent: 'space-between' }}>
          <Text variant="sm" color="success" live>
            {added.length} {t(`ajouté${added.length > 1 ? 's' : ''}`, 'added')}
          </Text>
          <Button label={t('Terminé', 'Done')} size="sm" onPress={() => router.back()} />
        </Row>
      ) : null}
      {message ? (
        <Text variant="sm" color="warning" live>
          {message}
        </Text>
      ) : null}
      {data?.hidden ? (
        <Row style={{ justifyContent: 'space-between' }}>
          <Text variant="sm" color="textMuted" style={{ flex: 1 }}>
            {data.hidden} {t('exercice(s) caché(s) : il te manque le matériel', 'exercise(s) hidden: you lack the equipment')}
          </Text>
          <Button label={t('Tout afficher', 'Show all')} size="sm" variant="secondary" onPress={() => setOnlyMine(false)} />
        </Row>
      ) : null}
      {data?.variants.length ? (
        <>
          <SectionTitle>{t('Variantes plus faciles ou plus dures', 'Easier or harder variations')}</SectionTitle>
          <View style={{ gap: space[2] }}>{data.variants.map(row)}</View>
          <SectionTitle>{t('Autres exercices', 'Other exercises')}</SectionTitle>
        </>
      ) : null}
      {data && data.list.length === 0 ? <EmptyState
          title={t('Aucun exercice', 'No exercise')}
          body={t('Essaie un autre mot, ou retire le filtre « Avec mon matériel ».', 'Try another word, or remove the “With my equipment” filter.')}
        /> : null}
      <View style={{ gap: space[2] }}>
        {(data?.list ?? []).map(row)}
      </View>
    </Screen>
  );
}
