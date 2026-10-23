import { router } from 'expo-router';
import { ChevronRight, GitBranch, Search } from 'lucide-react-native';
import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { useLoad } from '@/data/hooks';
import { listObjectives, searchExercises } from '@/data/exercises';
import type { Exercise } from '@/data/types';
import { radius, space, useTheme } from '@/theme/theme';
import { ExerciseFigure } from '@/ui/ExerciseFigure';
import { Chip, DifficultyMeter, EmptyState, ListRow, Row, Screen, Text } from '@/ui/primitives';

const CATEGORIES: { value: Exercise['category'] | null; label: string }[] = [
  { value: null, label: 'Tout' },
  { value: 'strength', label: 'Force' },
  { value: 'flexibility', label: 'Souplesse' },
  { value: 'balance', label: 'Équilibre' },
  { value: 'cardio', label: 'Cardio' },
  { value: 'skill', label: 'Figures' },
];

export default function Library() {
  const { colors } = useTheme();
  const [text, setText] = useState('');
  const [category, setCategory] = useState<Exercise['category'] | null>(null);
  const [objective, setObjective] = useState<string | null>(null);
  const [onlyMine, setOnlyMine] = useState(false);
  const { data: objectives } = useLoad(listObjectives);
  const { data } = useLoad(
    async (db) => {
      const loc = onlyMine ? await db.getFirstAsync<{ id: string }>('select id from locations where is_default = 1') : null;
      return searchExercises(db, { text, category, objective, atLocation: loc?.id ?? null });
    },
    [text, category, objective, onlyMine],
  );

  return (
    <Screen>
      <Text variant="2xl" header>
        Exercices
      </Text>
      <ListRow
        title="Arbres de progression"
        subtitle="Front lever, planche, muscle-up… toutes les étapes"
        leading={<GitBranch color={colors.accent} size={22} />}
        trailing={<ChevronRight color={colors.textMuted} size={18} />}
        onPress={() => router.push('/trees')}
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], borderWidth: 1, borderColor: colors.borderInput, borderRadius: radius.md, paddingHorizontal: space[3], backgroundColor: colors.surface }}>
        <Search color={colors.textMuted} size={20} />
        <TextInput
          accessibilityLabel="Rechercher un exercice"
          placeholder="Rechercher un exercice"
          placeholderTextColor={colors.textMuted}
          value={text}
          onChangeText={setText}
          style={{ flex: 1, minHeight: 48, color: colors.text, fontSize: 16 }}
        />
      </View>
      <Row wrap>
        {CATEGORIES.map((c) => (
          <Chip key={c.label} label={c.label} selected={category === c.value} onPress={() => setCategory(c.value)} />
        ))}
        <Chip label="Avec mon matériel" selected={onlyMine} onPress={() => setOnlyMine(!onlyMine)} />
      </Row>
      <Row wrap>
        {(objectives ?? []).map((o) => (
          <Chip key={o.id} label={o.name} selected={objective === o.id} onPress={() => setObjective(objective === o.id ? null : o.id)} />
        ))}
      </Row>
      <Text variant="sm" color="textMuted">
        {data ? `${data.length} exercice${data.length > 1 ? 's' : ''}` : 'Chargement…'}
      </Text>
      {data && data.length === 0 ? (
        <EmptyState title="Aucun exercice trouvé" body="Essaie un autre mot ou retire un filtre." />
      ) : (
        <View style={{ gap: space[2] }}>
          {(data ?? []).map((e) => (
            <ListRow
              key={e.id}
              title={e.name}
              subtitle={`${CATEGORIES.find((c) => c.value === e.category)?.label ?? ''}${e.mastery ? ` · maîtrise ${e.mastery}/5` : ''}`}
              leading={<ExerciseFigure exerciseId={e.id} category={e.category} size={52} />}
              trailing={
                <Row>
                  <DifficultyMeter value={e.difficulty} />
                  <ChevronRight color={colors.textMuted} size={18} />
                </Row>
              }
              onPress={() => router.push(`/exercise/${e.id}`)}
            />
          ))}
        </View>
      )}
    </Screen>
  );
}
