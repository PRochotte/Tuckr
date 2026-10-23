import { router } from 'expo-router';
import { Hammer, LayoutTemplate, Sparkles } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { createCustomProgram, createProgramFromTemplate } from '@/data/builder';
import { useDb } from '@/data/hooks';
import { generateProgram } from '@/data/programs';
import { PROGRAM_TEMPLATES } from '@/data/routines';
import { WEEKDAY_LONG, WEEKDAY_SHORT } from '@/data/util';
import { space, useTheme } from '@/theme/theme';
import { Button, Card, Chip, Field, MiniStepper, Row, Screen, Segmented, SectionTitle, Text } from '@/ui/primitives';

type Mode = 'build' | 'template' | 'generate';

export default function NewProgram() {
  const db = useDb();
  const { colors } = useTheme();
  const [mode, setMode] = useState<Mode>('build');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  // generator
  const [weekdays, setWeekdays] = useState<number[]>([1, 3, 5]);
  const [minutes, setMinutes] = useState(30);
  const [weeks, setWeeks] = useState(8);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setBusy(false);
      Alert.alert('Erreur', (e as Error).message);
    }
  }

  return (
    <Screen edges={['bottom']}>
      <Segmented<Mode>
        label="Façon de créer"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'build', label: 'Construire' },
          { value: 'template', label: 'Modèle' },
          { value: 'generate', label: 'Coach' },
        ]}
      />

      {mode === 'build' && (
        <View style={{ gap: space[3] }}>
          <Card>
            <Row>
              <Hammer color={colors.accent} size={20} />
              <Text weight="700">Construire mon programme</Text>
            </Row>
            <Text color="textMuted">Donne-lui un nom (Push, Pull, Haut du corps…), puis place tes routines sur les jours de la semaine où il revient.</Text>
          </Card>
          <Field label="Nom du programme" value={name} onChangeText={setName} placeholder="Ex. Push" />
          <Row wrap>
            {['Push', 'Pull', 'Jambes', 'Haut du corps', 'Gainage', 'Mobilité'].map((n) => (
              <Chip key={n} label={n} selected={name === n} onPress={() => setName(n)} />
            ))}
          </Row>
          <Button
            label="Créer et choisir les jours"
            size="lg"
            loading={busy}
            disabled={!name.trim()}
            onPress={() =>
              run(async () => {
                const id = await createCustomProgram(db, name);
                router.replace(`/program/edit/${id}`);
              })
            }
          />
        </View>
      )}

      {mode === 'template' && (
        <View style={{ gap: space[3] }}>
          <Row>
            <LayoutTemplate color={colors.accent} size={20} />
            <Text color="textMuted" style={{ flex: 1 }}>
              Un point de départ que tu peux ensuite modifier entièrement. Les exercices sont adaptés à ton matériel.
            </Text>
          </Row>
          {PROGRAM_TEMPLATES.map((t) => (
            <Card
              key={t.key}
              onPress={() =>
                run(async () => {
                  const { programId, swapped } = await createProgramFromTemplate(db, t.key);
                  if (swapped) Alert.alert('Adapté à ton matériel', `${swapped} exercice${swapped > 1 ? 's ont été remplacés' : ' a été remplacé'} par une variante faisable avec ton équipement.`);
                  router.replace(`/program/edit/${programId}`);
                })
              }
              accessibilityLabel={`Modèle ${t.name}`}>
              <Text weight="700">{t.name}</Text>
              <Text variant="sm" color="textMuted">
                {t.description}
              </Text>
              <Text variant="xs" color="textMuted">
                {t.days.map(([d]) => WEEKDAY_SHORT[d - 1]).join(' · ')}
              </Text>
            </Card>
          ))}
        </View>
      )}

      {mode === 'generate' && (
        <View style={{ gap: space[3] }}>
          <Card>
            <Row>
              <Sparkles color={colors.accent} size={20} />
              <Text weight="700">Généré par le coach</Text>
            </Row>
            <Text color="textMuted">Le coach prend les exercices de ton palier actuel dans chaque domaine. Il remplace ton programme généré précédent, pas tes programmes personnalisés.</Text>
          </Card>
          <SectionTitle>Jours</SectionTitle>
          <Row wrap>
            {WEEKDAY_LONG.map((d, i) => (
              <Chip key={d} label={d} selected={weekdays.includes(i + 1)} onPress={() => setWeekdays(weekdays.includes(i + 1) ? weekdays.filter((x) => x !== i + 1) : [...weekdays, i + 1])} />
            ))}
          </Row>
          <Row wrap>
            <MiniStepper label="Minutes par séance" value={minutes} onChange={setMinutes} min={10} max={180} step={5} />
            <MiniStepper label="Durée (semaines)" value={weeks} onChange={setWeeks} min={1} max={52} />
          </Row>
          <Button
            label="Générer et activer"
            size="lg"
            disabled={!weekdays.length}
            loading={busy}
            onPress={() =>
              run(async () => {
                let id = '';
                await db.withTransactionAsync(async () => {
                  id = await generateProgram(db, { weekdays, minutes, weeks, name: 'Programme du coach' });
                });
                router.replace(`/program/${id}`);
              })
            }
          />
        </View>
      )}
    </Screen>
  );
}
