import { router } from 'expo-router';
import { Hammer, LayoutTemplate, Sparkles } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { createCustomProgram, createProgramFromTemplate } from '@/data/builder';
import { useDb } from '@/data/hooks';
import { generateProgram } from '@/data/programs';
import { programTemplates } from '@/data/routines';
import { weekdayLong, weekdayShort } from '@/data/util';
import { space, useTheme } from '@/theme/theme';
import { Button, Card, Chip, Field, MiniStepper, Row, Screen, Segmented, SectionTitle, Text } from '@/ui/primitives';
import { t } from '@/i18n';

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
      Alert.alert(t('Erreur', 'Error'), (e as Error).message);
    }
  }

  return (
    <Screen edges={['bottom']}>
      <Segmented<Mode>
        label={t('Façon de créer', 'How to create')}
        value={mode}
        onChange={setMode}
        options={[
          { value: 'build', label: t('Construire', 'Build') },
          { value: 'template', label: t('Modèle', 'Template') },
          { value: 'generate', label: 'Coach' },
        ]}
      />

      {mode === 'build' && (
        <View style={{ gap: space[3] }}>
          <Card>
            <Row>
              <Hammer color={colors.accent} size={20} />
              <Text weight="700">{t('Construire mon programme', 'Build my program')}</Text>
            </Row>
            <Text color="textMuted">
              {t('Donne-lui un nom (Push, Pull, Haut du corps…), puis place tes routines sur les jours de la semaine où il revient.', 'Give it a name (Push, Pull, Upper body…), then place your routines on the weekdays it repeats.')}
            </Text>
          </Card>
          <Field label={t('Nom du programme', 'Program name')} value={name} onChangeText={setName} placeholder={t('Ex. Push', 'E.g. Push')} />
          <Row wrap>
            {['Push', 'Pull', t('Jambes', 'Legs'), t('Haut du corps', 'Upper body'), t('Gainage', 'Core'), t('Mobilité', 'Mobility')].map((n) => (
              <Chip key={n} label={n} selected={name === n} onPress={() => setName(n)} />
            ))}
          </Row>
          <Button
            label={t('Créer et choisir les jours', 'Create and pick the days')}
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
              {t('Un point de départ que tu peux ensuite modifier entièrement. Les exercices sont adaptés à ton matériel.', 'A starting point you can then change completely. Exercises are adapted to your equipment.')}
            </Text>
          </Row>
          {programTemplates().map((tpl) => (
            <Card
              key={tpl.key}
              onPress={() =>
                run(async () => {
                  const { programId, swapped } = await createProgramFromTemplate(db, tpl.key);
                  if (swapped)
                    Alert.alert(
                      t('Adapté à ton matériel', 'Adapted to your equipment'),
                      t(
                        `${swapped} exercice${swapped > 1 ? 's ont été remplacés' : ' a été remplacé'} par une variante faisable avec ton équipement.`,
                        `${swapped} exercise${swapped > 1 ? 's were' : ' was'} replaced by a variation you can do with your equipment.`,
                      ),
                    );
                  router.replace(`/program/edit/${programId}`);
                })
              }
              accessibilityLabel={`${t('Modèle', 'Template')} ${tpl.name}`}>
              <Text weight="700">{tpl.name}</Text>
              <Text variant="sm" color="textMuted">
                {tpl.description}
              </Text>
              <Text variant="xs" color="textMuted">
                {tpl.days.map(([d]) => weekdayShort()[d - 1]).join(' · ')}
                {tpl.runDays ? ` · ${t('course', 'runs')} ${tpl.runDays.map((d) => weekdayShort()[d - 1]).join(' · ')}` : ''}
                {tpl.weeks ? ` · ${tpl.weeks} ${t('semaines', 'weeks')}` : ''}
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
              <Text weight="700">{t('Généré par le coach', 'Built by the coach')}</Text>
            </Row>
            <Text color="textMuted">
              {t('Le coach prend les exercices de ton palier actuel dans chaque domaine. Il remplace ton programme généré précédent, pas tes programmes personnalisés.', 'The coach uses the exercises of your current tier in each area. It replaces your previous generated program, not your custom ones.')}
            </Text>
          </Card>
          <SectionTitle>{t('Jours', 'Days')}</SectionTitle>
          <Row wrap>
            {weekdayLong().map((d, i) => (
              <Chip key={d} label={d} selected={weekdays.includes(i + 1)} onPress={() => setWeekdays(weekdays.includes(i + 1) ? weekdays.filter((x) => x !== i + 1) : [...weekdays, i + 1])} />
            ))}
          </Row>
          <Row wrap>
            <MiniStepper label={t('Minutes par séance', 'Minutes per session')} value={minutes} onChange={setMinutes} min={10} max={180} step={5} />
            <MiniStepper label={t('Durée (semaines)', 'Length (weeks)')} value={weeks} onChange={setWeeks} min={1} max={52} />
          </Row>
          <Button
            label={t('Générer et activer', 'Generate and activate')}
            size="lg"
            disabled={!weekdays.length}
            loading={busy}
            onPress={() =>
              run(async () => {
                let id = '';
                await db.withTransactionAsync(async () => {
                  id = await generateProgram(db, { weekdays, minutes, weeks, name: t('Programme du coach', 'Coach program') });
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
