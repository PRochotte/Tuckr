import { router, useLocalSearchParams } from 'expo-router';
import { Check, Plus, Search } from 'lucide-react-native';
import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { searchExercises } from '@/data/exercises';
import { useDb, useLoad } from '@/data/hooks';
import { addItem } from '@/data/routines';
import type { Exercise } from '@/data/types';
import { radius, space, useTheme } from '@/theme/theme';
import { Button, Chip, DifficultyMeter, EmptyState, ListRow, qualityColor, Row, Screen, Text } from '@/ui/primitives';

const CATEGORIES: { value: Exercise['category'] | null; label: string }[] = [
  { value: null, label: 'Tout' },
  { value: 'strength', label: 'Force' },
  { value: 'flexibility', label: 'Souplesse' },
  { value: 'balance', label: 'Équilibre' },
  { value: 'cardio', label: 'Cardio' },
  { value: 'skill', label: 'Figures' },
];

// Adds exercises to a routine; stays open so several can be added in a row.
export default function PickExercise() {
  const { routine } = useLocalSearchParams<{ routine: string }>();
  const db = useDb();
  const { colors } = useTheme();
  const [text, setText] = useState('');
  const [category, setCategory] = useState<Exercise['category'] | null>(null);
  const [onlyMine, setOnlyMine] = useState(true);
  const [added, setAdded] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const { data } = useLoad(
    async (d) => {
      const loc = onlyMine ? await d.getFirstAsync<{ id: string }>('select id from locations where is_default = 1') : null;
      return searchExercises(d, { text, category, atLocation: loc?.id ?? null });
    },
    [text, category, onlyMine],
  );

  return (
    <Screen edges={['bottom']}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], borderWidth: 1, borderColor: colors.borderInput, borderRadius: radius.md, paddingHorizontal: space[3], backgroundColor: colors.surface }}>
        <Search color={colors.textMuted} size={20} />
        <TextInput
          accessibilityLabel="Rechercher un exercice"
          placeholder="Rechercher un exercice"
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
        <Chip label="Avec mon matériel" selected={onlyMine} onPress={() => setOnlyMine(!onlyMine)} />
      </Row>
      {added.length ? (
        <Row style={{ justifyContent: 'space-between' }}>
          <Text variant="sm" color="success" live>
            {added.length} ajouté{added.length > 1 ? 's' : ''}
          </Text>
          <Button label="Terminé" size="sm" onPress={() => router.back()} />
        </Row>
      ) : null}
      {message ? (
        <Text variant="sm" color="warning" live>
          {message}
        </Text>
      ) : null}
      {data && data.length === 0 ? <EmptyState title="Aucun exercice" body="Essaie un autre mot, ou retire le filtre « Avec mon matériel »." /> : null}
      <View style={{ gap: space[2] }}>
        {(data ?? []).map((e) => {
          const n = added.filter((x) => x === e.id).length;
          return (
            <ListRow
              key={e.id}
              title={e.name}
              subtitle={`${CATEGORIES.find((c) => c.value === e.category)?.label ?? ''} · ${e.default_unit === 'seconds' ? 'en secondes' : 'en répétitions'}`}
              leading={<View style={{ width: 8, alignSelf: 'stretch', borderRadius: 4, backgroundColor: colors[qualityColor[e.category]] }} />}
              trailing={
                <Row>
                  <DifficultyMeter value={e.difficulty} />
                  {n ? <Check color={colors.success} size={20} /> : <Plus color={colors.accent} size={20} />}
                </Row>
              }
              onPress={async () => {
                try {
                  await addItem(db, routine, e.id);
                  setAdded([...added, e.id]);
                  setMessage(null);
                } catch (err) {
                  setMessage((err as Error).message);
                }
              }}
            />
          );
        })}
      </View>
    </Screen>
  );
}
