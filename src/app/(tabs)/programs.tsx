import { router, useLocalSearchParams } from 'expo-router';
import { ChevronRight, Footprints, Plus, Upload } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Platform, View } from 'react-native';

import { useDb, useLoad } from '@/data/hooks';
import { importProgram, pickProgramFile, previewProgram } from '@/data/importProgram';
import { listJourneys } from '@/data/programs';
import { listRoutines, newRoutine } from '@/data/routines';
import { nextRun } from '@/data/runs';
import { weekdayShort } from '@/data/util';
import { radius, space, useTheme } from '@/theme/theme';
import { Button, Card, EmptyState, ProgressBar, programColor, Row, Screen, Segmented, Text } from '@/ui/primitives';
import { t } from '@/i18n';

const STATUS = (s: string) =>
  ({ active: t('Actif', 'Active'), paused: t('En pause', 'Paused'), draft: t('Brouillon', 'Draft'), done: t('Terminé', 'Finished'), archived: t('Archivé', 'Archived') })[s] ?? s;
const SOURCE = (s: string) =>
  ({ generated: t('Généré par le coach', 'Built by the coach'), custom: t('Personnalisé', 'Custom'), imported: t('Importé', 'Imported'), builtin: t('Modèle', 'Template') })[s] ?? '';

function ask(title: string, body: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${body}`));
  return new Promise((resolve) =>
    Alert.alert(title, body, [
      { text: t('Annuler', 'Cancel'), style: 'cancel', onPress: () => resolve(false) },
      { text: t('Importer', 'Import'), onPress: () => resolve(true) },
    ]),
  );
}

export default function Plans() {
  const db = useDb();
  const { colors, scheme } = useTheme();
  // ?tab=routines&at=… (from Today) opens the routines; a new `at` wins over the last manual choice
  const { tab: asked, at } = useLocalSearchParams<{ tab?: string; at?: string }>();
  const [picked, setPicked] = useState<{ at?: string; tab: 'programs' | 'routines' } | null>(null);
  const tab = picked && picked.at === at ? picked.tab : asked === 'routines' ? 'routines' : 'programs';
  const setTab = (v: 'programs' | 'routines') => setPicked({ at, tab: v });
  const { data: programs, reload: reloadPrograms } = useLoad(listJourneys);
  const { data: routines, reload: reloadRoutines } = useLoad(listRoutines);
  const [importing, setImporting] = useState(false);
  async function importFile() {
    setImporting(true);
    try {
      const file = await pickProgramFile();
      if (!file || !(await ask(file.nom, await previewProgram(db, file)))) return;
      const id = await importProgram(db, file);
      reloadPrograms();
      reloadRoutines();
      router.push(`/program/${id}`);
    } catch (e) {
      Alert.alert(t('Import impossible', 'Import failed'), (e as Error).message);
    } finally {
      setImporting(false);
    }
  }
  const { data: run } = useLoad((d) => nextRun(d));
  const active = (programs ?? []).filter((p) => p.status === 'active');
  const others = (programs ?? []).filter((p) => p.status !== 'active');

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text variant="2xl" header>
          {t('Plans', 'Plans')}
        </Text>
        {tab === 'programs' ? (
          <Row gap={2}>
            <Button
              label={t('Importer', 'Import')}
              size="sm"
              variant="secondary"
              loading={importing}
              onPress={importFile}
              accessibilityHint={t('Importe un programme depuis un fichier JSON', 'Imports a program from a JSON file')}
              icon={<Upload color={colors.text} size={18} />}
            />
            <Button label={t('Programme', 'Program')} size="sm" onPress={() => router.push('/program/new')} icon={<Plus color={colors.onAccent} size={18} />} />
          </Row>
        ) : (
          <Button
            label={t('Routine', 'Routine')}
            size="sm"
            onPress={async () => router.push(`/routine/${await newRoutine(db)}`)}
            icon={<Plus color={colors.onAccent} size={18} />}
          />
        )}
      </Row>
      <Segmented
        label={t('Afficher', 'Show')}
        value={tab}
        onChange={setTab}
        options={[
          { value: 'programs', label: `${t('Programmes', 'Programs')}${programs ? ` (${programs.length})` : ''}` },
          { value: 'routines', label: `Routines${routines ? ` (${routines.length})` : ''}` },
        ]}
      />

      {tab === 'programs' ? (
        <>
          <Card onPress={() => router.push('/run')} accessibilityLabel={t('Course à pied', 'Running')}>
            <Row>
              <Footprints color={colors.success} size={20} />
              <View style={{ flex: 1 }}>
                <Text weight="700">{t('Course à pied', 'Running')}</Text>
                <Text variant="sm" color="textMuted">
                  {run ? `${t('Prochaine', 'Next')} : ${run.title}` : t('Enregistre tes sorties et suis ton programme.', 'Log your runs and follow your plan.')}
                </Text>
              </View>
              <ChevronRight color={colors.textMuted} size={18} />
            </Row>
          </Card>
          {programs && programs.length === 0 ? (
            <EmptyState
              title={t('Aucun programme', 'No program')}
              body={t('Crée un programme Push, Pull, Jambes… et choisis ses jours. Tu peux en avoir plusieurs actifs en même temps.', 'Create a Push, Pull, Legs… program and pick its days. Several can be active at the same time.')}
              action={<Button label={t('Créer un programme', 'Create a program')} onPress={() => router.push('/program/new')} />}
            />
          ) : null}
          {active.length ? (
            <Text variant="sm" color="textMuted">
              {t(`${active.length} actif${active.length > 1 ? 's' : ''} : leurs séances s’additionnent dans ta semaine.`, `${active.length} active: their sessions add up in your week.`)}
            </Text>
          ) : null}
          {[...active, ...others].map((j) => {
            const days: number[] = j.weekdays ? JSON.parse(j.weekdays) : [];
            return (
              <Card key={j.id} onPress={() => router.push(`/program/${j.id}`)} accessibilityLabel={`${j.name}, ${STATUS(j.status)}`}>
                <Row style={{ alignItems: 'stretch' }}>
                  <View style={{ width: 6, borderRadius: radius.pill, backgroundColor: programColor(j.color, scheme), opacity: j.status === 'active' ? 1 : 0.4 }} />
                  <View style={{ flex: 1, gap: space[1] }}>
                    <Text variant="xs" color={j.status === 'active' ? 'accentStrong' : 'textMuted'}>
                      {STATUS(j.status)} · {SOURCE(j.source)}
                    </Text>
                    <Text variant="lg" numberOfLines={2}>
                      {j.name}
                    </Text>
                    <Row gap={1}>
                      {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                        <View
                          key={d}
                          accessibilityLabel={days.includes(d) ? `${weekdayShort()[d - 1]} ${t('entraînement', 'training')}` : undefined}
                          style={{
                            width: 26,
                            height: 26,
                            borderRadius: radius.pill,
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: days.includes(d) ? colors.accentSoft : colors.surface2,
                          }}>
                          <Text variant="xs" color={days.includes(d) ? 'accentStrong' : 'textMuted'}>
                            {weekdayShort()[d - 1]}
                          </Text>
                        </View>
                      ))}
                    </Row>
                    {j.duration_weeks && j.planned ? <ProgressBar value={j.done / j.planned} label={t(`${j.done} séances faites sur ${j.planned}`, `${j.done} of ${j.planned} sessions done`)} /> : null}
                    <Text variant="xs" color="textMuted">
                      {j.routines} routine{j.routines > 1 ? 's' : ''} · {j.duration_weeks ? t(`${j.duration_weeks} semaines`, `${j.duration_weeks} weeks`) : t('sans fin', 'open-ended')}
                      {j.duration_weeks && j.planned ? ` · ${j.done}/${j.planned} ${t('séances', 'sessions')}` : t(` · ${j.done} séance${j.done > 1 ? 's' : ''} faite${j.done > 1 ? 's' : ''}`, ` · ${j.done} session${j.done > 1 ? 's' : ''} done`)}
                    </Text>
                  </View>
                  <ChevronRight color={colors.textMuted} size={20} />
                </Row>
              </Card>
            );
          })}
        </>
      ) : (
        <>
          {routines && routines.length === 0 ? (
            <EmptyState
              title={t('Aucune routine', 'No routine')}
              body={t('Une routine est une séance type : une liste d’exercices avec leurs séries, répétitions et repos.', 'A routine is a session template: a list of exercises with their sets, reps and rest.')}
            />
          ) : null}
          {(routines ?? []).map((r) => (
            <Card key={r.id} onPress={() => router.push(`/routine/${r.id}`)} accessibilityLabel={r.name}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text weight="700" numberOfLines={2}>
                    {r.name}
                  </Text>
                  <Text variant="sm" color="textMuted">
                    {r.items} {t('exercice', 'exercise')}{r.items > 1 ? 's' : ''}
                    {r.est_minutes ? ` · ~${r.est_minutes} min` : ''}
                    {r.programs ? t(` · dans ${r.programs} programme${r.programs > 1 ? 's' : ''}`, ` · in ${r.programs} program${r.programs > 1 ? 's' : ''}`) : ''}
                  </Text>
                </View>
                <ChevronRight color={colors.textMuted} size={20} />
              </Row>
            </Card>
          ))}
        </>
      )}
    </Screen>
  );
}
