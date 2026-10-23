import { router } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

import { useDb } from '@/data/hooks';
import { generateProgram } from '@/data/programs';
import { WEEKDAY_LONG } from '@/data/util';
import { space } from '@/theme/theme';
import { Button, Card, Chip, Field, Row, Screen, Text } from '@/ui/primitives';

// Step 1 of the program builder: generate from the coach tiers.
// The full hand-built editor (slots, phases, per-exercise parameters) is the next milestone.
export default function NewProgram() {
  const db = useDb();
  const [name, setName] = useState('Mon programme');
  const [weekdays, setWeekdays] = useState<number[]>([1, 3, 5]);
  const [minutes, setMinutes] = useState('30');
  const [weeks, setWeeks] = useState('8');
  const [busy, setBusy] = useState(false);
  const m = Number(minutes);
  const w = Number(weeks);
  const valid = weekdays.length > 0 && m >= 10 && m <= 180 && w >= 1 && w <= 52 && name.trim().length > 0;

  return (
    <Screen edges={['bottom']}>
      <Card>
        <Text weight="700">Générer à partir de mes paliers</Text>
        <Text color="textMuted">Le coach choisit les exercices de ton palier actuel dans chaque domaine et les répartit sur tes jours.</Text>
      </Card>
      <Field label="Nom" value={name} onChangeText={setName} error={name.trim() ? undefined : 'Donne un nom au programme'} />
      <Text weight="600">Jours d’entraînement</Text>
      <Row wrap>
        {WEEKDAY_LONG.map((d, i) => (
          <Chip key={d} label={d} selected={weekdays.includes(i + 1)} onPress={() => setWeekdays(weekdays.includes(i + 1) ? weekdays.filter((x) => x !== i + 1) : [...weekdays, i + 1])} />
        ))}
      </Row>
      <Row style={{ gap: space[3] }}>
        <Card style={{ flex: 1, padding: 0 }}>
          <Field label="Minutes par séance" value={minutes} onChangeText={setMinutes} keyboardType="number-pad" error={m >= 10 && m <= 180 ? undefined : '10 à 180'} />
        </Card>
        <Card style={{ flex: 1, padding: 0 }}>
          <Field label="Durée (semaines)" value={weeks} onChangeText={setWeeks} keyboardType="number-pad" error={w >= 1 && w <= 52 ? undefined : '1 à 52'} />
        </Card>
      </Row>
      <Button
        label="Créer et activer"
        size="lg"
        disabled={!valid}
        loading={busy}
        onPress={async () => {
          setBusy(true);
          try {
            let id = '';
            await db.withTransactionAsync(async () => {
              id = await generateProgram(db, { weekdays, minutes: m, weeks: w, name: name.trim() });
            });
            router.replace(`/program/${id}`);
          } catch (e) {
            setBusy(false);
            Alert.alert('Erreur', (e as Error).message);
          }
        }}
      />
      <Text variant="sm" color="textMuted" center>
        Construire un programme à la main (jours, phases, exercices et réglages) arrive dans la prochaine étape du développement.
      </Text>
    </Screen>
  );
}
