import { router } from 'expo-router';
import { Check, Lock } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { getMessages, getTiers, getTrackStates, lastQuiz, replaceTracks, type Criterion } from '@/coach/engine';
import { QuizForm } from '@/coach/QuizForm';
import { EMPTY_QUIZ, placeFromQuiz, type QuizAnswers } from '@/coach/quiz';
import { TRACKS } from '@/db/catalog/tracks';
import { useDb, useLoad } from '@/data/hooks';
import { space, useTheme } from '@/theme/theme';
import { CoachCard } from '@/ui/CoachCard';
import { Button, Card, Chip, ProgressBar, Row, Screen, SectionTitle, Text } from '@/ui/primitives';

const SKILL_TRACKS = TRACKS.filter((t) => t.skill).map((t) => [t.slug, t.name] as const);

export default function Coach() {
  const db = useDb();
  const { colors } = useTheme();
  const [recheck, setRecheck] = useState<{ quiz: QuizAnswers; skills: string[] } | null>(null);
  const { data, reload } = useLoad(async (d) => {
    const tracks = await getTrackStates(d);
    const tiers = await Promise.all(tracks.map((t) => getTiers(d, t.track_id)));
    const names = new Map(
      (await d.getAllAsync<{ id: string; name: string; default_unit: string }>('select id, name, default_unit from exercises')).map((e) => [e.id, e]),
    );
    return { tracks, tiers, names, messages: await getMessages(d), quiz: await lastQuiz(d) };
  });

  if (recheck) {
    return (
      <Screen edges={['bottom']}>
        <Text variant="xl">Nouveau test de niveau</Text>
        <Text color="textMuted">Tes paliers seront remplacés par ces réponses. Ton historique ne change pas.</Text>
        <QuizForm value={recheck.quiz} onChange={(quiz) => setRecheck({ ...recheck, quiz })} />
        <Card>
          <Text weight="700">Figures à suivre</Text>
          <Text variant="xs" color="textMuted">
            Le coach suit aussi les figures que tu travailles déjà, même si tu ne les coches pas.
          </Text>
          <Row wrap gap={1}>
            {SKILL_TRACKS.map(([slug, name]) => (
              <Chip
                key={slug}
                label={name}
                selected={recheck.skills.includes(slug)}
                onPress={() => setRecheck({ ...recheck, skills: recheck.skills.includes(slug) ? recheck.skills.filter((x) => x !== slug) : [...recheck.skills, slug] })}
              />
            ))}
          </Row>
        </Card>
        <Row>
          <Button label="Annuler" variant="secondary" onPress={() => setRecheck(null)} style={{ flex: 1 }} />
          <Button
            label="Enregistrer"
            style={{ flex: 2 }}
            onPress={async () => {
              await replaceTracks(db, placeFromQuiz(recheck.quiz, recheck.skills), recheck.quiz);
              setRecheck(null);
              reload();
            }}
          />
        </Row>
      </Screen>
    );
  }

  return (
    <Screen edges={['bottom']}>
      <Card tone="accent">
        <Text weight="700">Ton coach suit tes paliers</Text>
        <Text color="textMuted">
          Chaque domaine avance par paliers. Valide les critères pendant tes séances pour débloquer le suivant ; le coach adapte alors ton programme.
        </Text>
        <Row wrap>
          <Button label="Refaire le test de niveau" size="sm" variant="secondary" onPress={() => setRecheck({ quiz: data?.quiz ?? EMPTY_QUIZ, skills: (data?.tracks ?? []).map((t) => t.slug).filter((x) => SKILL_TRACKS.some(([k]) => k === x)) })} />
          <Button label="Nouveau programme" size="sm" variant="ghost" onPress={() => router.push('/program/new')} />
        </Row>
      </Card>

      {(data?.messages ?? []).map((m) => (
        <CoachCard key={m.id} message={m} onChange={reload} />
      ))}

      {(data?.tracks ?? []).map((t, idx) => (
        <View key={t.track_id} style={{ gap: space[2] }}>
          <SectionTitle>
            {t.name} · palier {t.current_tier}/{t.max_tier}
          </SectionTitle>
          {(data?.tiers[idx] ?? []).map((tier) => {
            const crit: Criterion[] = JSON.parse(tier.criteria);
            const state = tier.tier < t.current_tier ? 'done' : tier.tier === t.current_tier ? 'current' : 'locked';
            return (
              <Card key={tier.id} selected={state === 'current'} accessibilityLabel={`Palier ${tier.tier}, ${tier.name}, ${state === 'done' ? 'validé' : state === 'current' ? 'en cours' : 'verrouillé'}`}>
                <Row>
                  {state === 'done' ? <Check color={colors.success} size={20} /> : state === 'locked' ? <Lock color={colors.textMuted} size={18} /> : null}
                  <Text weight="700" color={state === 'locked' ? 'textMuted' : 'text'} style={{ flex: 1 }}>
                    {tier.tier}. {tier.name}
                  </Text>
                </Row>
                {state !== 'done' ? (
                  <Text variant="sm" color="textMuted">
                    Pour valider :{' '}
                    {crit
                      .map((c) => {
                        const ex = data?.names.get(c.exercise_id);
                        return `${c.sets} × ${c.target} ${ex?.default_unit === 'seconds' ? 's' : 'rép.'} ${ex?.name ?? ''}${c.load ? ` +${c.load} kg` : ''} (${c.sessions} séance${c.sessions > 1 ? 's' : ''})`;
                      })
                      .join(' et ')}
                  </Text>
                ) : null}
                {state === 'current' ? (
                  <>
                    <ProgressBar value={t.progress} label={`${Math.round(t.progress * 100)} % des critères`} />
                    {tier.advice ? <Text variant="sm">{tier.advice}</Text> : null}
                  </>
                ) : null}
              </Card>
            );
          })}
        </View>
      ))}
    </Screen>
  );
}
