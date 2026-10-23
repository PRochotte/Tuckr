import { router } from 'expo-router';
import { Check, Lock } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { getMessages, getTiers, getTrackStates, lastQuiz, replaceTracks, type Criterion } from '@/coach/engine';
import { QuizForm } from '@/coach/QuizForm';
import { EMPTY_QUIZ, placeFromQuiz, type QuizAnswers } from '@/coach/quiz';
import { TRACKS } from '@/db/catalog/tracks';
import { trackName } from '@/db/seed';
import { useDb, useLoad } from '@/data/hooks';
import { space, useTheme } from '@/theme/theme';
import { CoachCard } from '@/ui/CoachCard';
import { Button, Card, Chip, ProgressBar, Row, Screen, SectionTitle, Text } from '@/ui/primitives';
import { getLang, t } from '@/i18n';

const skillTracks = () => TRACKS.filter((x) => x.skill).map((x) => [x.slug, trackName(x.slug, x.name, getLang())] as const);

export default function Coach() {
  const db = useDb();
  const { colors } = useTheme();
  const SKILL_TRACKS = skillTracks();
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
        <Text variant="xl">{t('Nouveau test de niveau', 'New level test')}</Text>
        <Text color="textMuted">{t('Tes paliers seront remplacés par ces réponses. Ton historique ne change pas.', 'Your tiers will be replaced by these answers. Your history does not change.')}</Text>
        <QuizForm value={recheck.quiz} onChange={(quiz) => setRecheck({ ...recheck, quiz })} />
        <Card>
          <Text weight="700">{t('Figures à suivre', 'Skills to follow')}</Text>
          <Text variant="xs" color="textMuted">
            {t('Le coach suit aussi les figures que tu travailles déjà, même si tu ne les coches pas.', 'The coach also follows the skills you already work on, even if you do not tick them.')}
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
          <Button label={t('Annuler', 'Cancel')} variant="secondary" onPress={() => setRecheck(null)} style={{ flex: 1 }} />
          <Button
            label={t('Enregistrer', 'Save')}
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
        <Text weight="700">{t('Ton coach suit tes paliers', 'Your coach follows your tiers')}</Text>
        <Text color="textMuted">
          {t('Chaque domaine avance par paliers. Valide les critères pendant tes séances pour débloquer le suivant ; le coach adapte alors ton programme.', 'Each area moves up in tiers. Meet the criteria during your sessions to unlock the next one; the coach then adapts your program.')}
        </Text>
        <Row wrap>
          <Button label={t('Refaire le test de niveau', 'Retake the level test')} size="sm" variant="secondary" onPress={() => setRecheck({ quiz: data?.quiz ?? EMPTY_QUIZ, skills: (data?.tracks ?? []).map((tk) => tk.slug).filter((x) => SKILL_TRACKS.some(([k]) => k === x)) })} />
          <Button label={t('Nouveau programme', 'New program')} size="sm" variant="ghost" onPress={() => router.push('/program/new')} />
        </Row>
      </Card>

      {(data?.messages ?? []).map((m) => (
        <CoachCard key={m.id} message={m} onChange={reload} />
      ))}

      {(data?.tracks ?? []).map((tk, idx) => (
        <View key={tk.track_id} style={{ gap: space[2] }}>
          <SectionTitle>
            {tk.name} · {t('palier', 'tier')} {tk.current_tier}/{tk.max_tier}
          </SectionTitle>
          {(data?.tiers[idx] ?? []).map((tier) => {
            const crit: Criterion[] = JSON.parse(tier.criteria);
            const state = tier.tier < tk.current_tier ? 'done' : tier.tier === tk.current_tier ? 'current' : 'locked';
            return (
              <Card key={tier.id} selected={state === 'current'} accessibilityLabel={`${t('Palier', 'Tier')} ${tier.tier}, ${tier.name}, ${state === 'done' ? t('validé', 'passed') : state === 'current' ? t('en cours', 'in progress') : t('verrouillé', 'locked')}`}>
                <Row>
                  {state === 'done' ? <Check color={colors.success} size={20} /> : state === 'locked' ? <Lock color={colors.textMuted} size={18} /> : null}
                  <Text weight="700" color={state === 'locked' ? 'textMuted' : 'text'} style={{ flex: 1 }}>
                    {tier.tier}. {tier.name}
                  </Text>
                </Row>
                {state !== 'done' ? (
                  <Text variant="sm" color="textMuted">
                    {t('Pour valider', 'To pass')} :{' '}
                    {crit
                      .map((c) => {
                        const ex = data?.names.get(c.exercise_id);
                        return `${c.sets} × ${c.target} ${ex?.default_unit === 'seconds' ? 's' : t('rép.', 'reps')} ${ex?.name ?? ''}${c.load ? ` +${c.load} kg` : ''} (${c.sessions} ${c.sessions > 1 ? t('séances', 'sessions') : t('séance', 'session')})`;
                      })
                      .join(t(' et ', ' and '))}
                  </Text>
                ) : null}
                {state === 'current' ? (
                  <>
                    <ProgressBar value={tk.progress} label={t(`${Math.round(tk.progress * 100)} % des critères`, `${Math.round(tk.progress * 100)}% of the criteria`)} />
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
