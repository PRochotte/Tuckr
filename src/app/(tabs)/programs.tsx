import { router } from 'expo-router';
import { ChevronRight, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { useDb, useLoad } from '@/data/hooks';
import { listJourneys } from '@/data/programs';
import { listRoutines, newRoutine } from '@/data/routines';
import { WEEKDAY_SHORT } from '@/data/util';
import { radius, space, useTheme } from '@/theme/theme';
import { Button, Card, EmptyState, ProgressBar, programColor, Row, Screen, Segmented, Text } from '@/ui/primitives';

const STATUS: Record<string, string> = { active: 'Actif', paused: 'En pause', draft: 'Brouillon', done: 'Terminé', archived: 'Archivé' };
const SOURCE: Record<string, string> = { generated: 'Généré par le coach', custom: 'Personnalisé', imported: 'Importé', builtin: 'Modèle' };

export default function Plans() {
  const db = useDb();
  const { colors, scheme } = useTheme();
  const [tab, setTab] = useState<'programs' | 'routines'>('programs');
  const { data: programs } = useLoad(listJourneys);
  const { data: routines } = useLoad(listRoutines);
  const active = (programs ?? []).filter((p) => p.status === 'active');
  const others = (programs ?? []).filter((p) => p.status !== 'active');

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text variant="2xl" header>
          Plans
        </Text>
        {tab === 'programs' ? (
          <Button label="Programme" size="sm" onPress={() => router.push('/program/new')} icon={<Plus color={colors.onAccent} size={18} />} />
        ) : (
          <Button
            label="Routine"
            size="sm"
            onPress={async () => router.push(`/routine/${await newRoutine(db)}`)}
            icon={<Plus color={colors.onAccent} size={18} />}
          />
        )}
      </Row>
      <Segmented
        label="Afficher"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'programs', label: `Programmes${programs ? ` (${programs.length})` : ''}` },
          { value: 'routines', label: `Routines${routines ? ` (${routines.length})` : ''}` },
        ]}
      />

      {tab === 'programs' ? (
        <>
          {programs && programs.length === 0 ? (
            <EmptyState
              title="Aucun programme"
              body="Crée un programme Push, Pull, Jambes… et choisis ses jours. Tu peux en avoir plusieurs actifs en même temps."
              action={<Button label="Créer un programme" onPress={() => router.push('/program/new')} />}
            />
          ) : null}
          {active.length ? (
            <Text variant="sm" color="textMuted">
              {active.length} actif{active.length > 1 ? 's' : ''} : leurs séances s’additionnent dans ta semaine.
            </Text>
          ) : null}
          {[...active, ...others].map((j) => {
            const days: number[] = j.weekdays ? JSON.parse(j.weekdays) : [];
            return (
              <Card key={j.id} onPress={() => router.push(`/program/${j.id}`)} accessibilityLabel={`${j.name}, ${STATUS[j.status]}`}>
                <Row style={{ alignItems: 'stretch' }}>
                  <View style={{ width: 6, borderRadius: radius.pill, backgroundColor: programColor(j.color, scheme), opacity: j.status === 'active' ? 1 : 0.4 }} />
                  <View style={{ flex: 1, gap: space[1] }}>
                    <Text variant="xs" color={j.status === 'active' ? 'accentStrong' : 'textMuted'}>
                      {STATUS[j.status]} · {SOURCE[j.source] ?? ''}
                    </Text>
                    <Text variant="lg" numberOfLines={2}>
                      {j.name}
                    </Text>
                    <Row gap={1}>
                      {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                        <View
                          key={d}
                          accessibilityLabel={days.includes(d) ? `${WEEKDAY_SHORT[d - 1]} entraînement` : undefined}
                          style={{
                            width: 26,
                            height: 26,
                            borderRadius: radius.pill,
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: days.includes(d) ? colors.accentSoft : colors.surface2,
                          }}>
                          <Text variant="xs" color={days.includes(d) ? 'accentStrong' : 'textMuted'}>
                            {WEEKDAY_SHORT[d - 1]}
                          </Text>
                        </View>
                      ))}
                    </Row>
                    {j.duration_weeks && j.planned ? <ProgressBar value={j.done / j.planned} label={`${j.done} séances faites sur ${j.planned}`} /> : null}
                    <Text variant="xs" color="textMuted">
                      {j.routines} routine{j.routines > 1 ? 's' : ''} · {j.duration_weeks ? `${j.duration_weeks} semaines` : 'sans fin'}
                      {j.duration_weeks && j.planned ? ` · ${j.done}/${j.planned} séances` : ` · ${j.done} séance${j.done > 1 ? 's' : ''} faite${j.done > 1 ? 's' : ''}`}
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
            <EmptyState title="Aucune routine" body="Une routine est une séance type : une liste d’exercices avec leurs séries, répétitions et repos." />
          ) : null}
          {(routines ?? []).map((r) => (
            <Card key={r.id} onPress={() => router.push(`/routine/${r.id}`)} accessibilityLabel={r.name}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text weight="700" numberOfLines={2}>
                    {r.name}
                  </Text>
                  <Text variant="sm" color="textMuted">
                    {r.items} exercice{r.items > 1 ? 's' : ''}
                    {r.est_minutes ? ` · ~${r.est_minutes} min` : ''}
                    {r.programs ? ` · dans ${r.programs} programme${r.programs > 1 ? 's' : ''}` : ''}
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
