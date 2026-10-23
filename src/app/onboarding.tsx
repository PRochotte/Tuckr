import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { QuizForm } from '@/coach/QuizForm';
import { EMPTY_QUIZ, placeFromQuiz, SKILL_OBJECTIVE_TRACK, type QuizAnswers } from '@/coach/quiz';
import { useDb, useLoad, useProfile } from '@/data/hooks';
import { listEquipment, listObjectives } from '@/data/exercises';
import { completeOnboarding } from '@/data/profile';
import { weekdayLong } from '@/data/util';
import { space, useTheme } from '@/theme/theme';
import { Button, Chip, Field, Row, Screen, Segmented, Text } from '@/ui/primitives';
import { t } from '@/i18n';

const steps = () => [t('Profil', 'Profile'), t('Niveau', 'Level'), t('Équipement', 'Equipment'), t('Objectifs', 'Goals')];
type Kind = 'home' | 'gym' | 'park' | 'other';
const kindLabel = (): Record<Kind, string> => ({ home: t('Maison', 'Home'), gym: t('Salle', 'Gym'), park: t('Parc', 'Park'), other: t('Autre', 'Other') });
const KIND_DEFAULTS: Record<Kind, string[]> = {
  home: ['eq.mat', 'eq.wall', 'eq.bench'],
  gym: ['eq.pullup-bar', 'eq.dip-bars', 'eq.bench', 'eq.dumbbells', 'eq.barbell', 'eq.bands', 'eq.mat', 'eq.box', 'eq.weight-belt', 'eq.cable', 'eq.kettlebell', 'eq.rings'],
  park: ['eq.pullup-bar', 'eq.dip-bars', 'eq.bench', 'eq.wall'],
  other: [],
};

function StepHeader({ step }: { step: number }) {
  const { colors } = useTheme();
  const STEPS = steps();
  return (
    <View accessibilityLabel={t(`Étape ${step + 1} sur ${STEPS.length}, ${STEPS[step]}`, `Step ${step + 1} of ${STEPS.length}, ${STEPS[step]}`)} style={{ flexDirection: 'row', gap: space[2] }}>
      {STEPS.map((s, i) => (
        <View key={s} style={{ flex: 1, gap: space[1] }}>
          <Text variant="xs" color={i === step ? 'text' : 'textMuted'} weight={i === step ? '700' : '500'}>
            {s}
          </Text>
          <View style={{ height: 4, borderRadius: 2, backgroundColor: i <= step ? colors.accent : colors.surface2 }} />
        </View>
      ))}
    </View>
  );
}

export default function Onboarding() {
  const db = useDb();
  const { refresh } = useProfile();
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [weekdays, setWeekdays] = useState<number[]>([1, 3, 5]);
  const [minutes, setMinutes] = useState('30');
  const [quiz, setQuiz] = useState<QuizAnswers>(EMPTY_QUIZ);
  const [kind, setKind] = useState<Kind>('home');
  const [equipment, setEquipment] = useState<string[]>(KIND_DEFAULTS.home);
  const [objectives, setObjectives] = useState<string[]>(['push-up', 'pull-up']);
  const [saving, setSaving] = useState(false);
  const KIND_LABEL = kindLabel();
  const STEPS = steps();
  const { data: allEquipment } = useLoad(listEquipment);
  const { data: allObjectives } = useLoad(listObjectives);

  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const minutesNum = Number(minutes);
  const minutesError = !minutesNum || minutesNum < 10 || minutesNum > 180 ? t('Entre 10 et 180 minutes', 'Between 10 and 180 minutes') : undefined;

  const canNext = [weekdays.length > 0 && !minutesError, true, true, objectives.length > 0][step];

  async function finish() {
    setSaving(true);
    try {
      await completeOnboarding(db, {
        name,
        tiers: placeFromQuiz(quiz, objectives.map((o) => SKILL_OBJECTIVE_TRACK[o]).filter(Boolean)),
        quiz,
        location: { name: KIND_LABEL[kind], kind, equipment },
        objectives,
        weekdays,
        minutes: minutesNum,
      });
      await refresh();
      router.replace('/');
    } catch (e) {
      Alert.alert(t('Impossible de créer le programme', 'Could not create the program'), (e as Error).message);
      setSaving(false);
    }
  }

  return (
    <Screen edges={['top', 'bottom']}>
      <Text variant="2xl" header>
        {t('Démarrage rapide', 'Quick start')}
      </Text>
      <StepHeader step={step} />

      {step === 0 && (
        <View style={{ gap: space[4] }}>
          <Text color="textMuted">{t('Quelques réponses et ton premier programme est prêt. Tout reste sur ton téléphone.', 'A few answers and your first program is ready. Everything stays on your phone.')}</Text>
          <Field label={t('Ton prénom (facultatif)', 'Your first name (optional)')} value={name} onChangeText={setName} placeholder={t('Prénom', 'First name')} />
          <Text weight="600">{t('Quels jours veux-tu t’entraîner ?', 'Which days do you want to train?')}</Text>
          <Row wrap>
            {weekdayLong().map((d, i) => (
              <Chip key={d} label={d} selected={weekdays.includes(i + 1)} onPress={() => setWeekdays(toggle(weekdays, i + 1))} />
            ))}
          </Row>
          <Field label={t('Durée d’une séance (minutes)', 'Session length (minutes)')} value={minutes} onChangeText={setMinutes} keyboardType="number-pad" error={minutesError} />
        </View>
      )}

      {step === 1 && (
        <View style={{ gap: space[4] }}>
          <Text color="textMuted">
            {t('Le coach te place sur un palier dans chaque domaine, du débutant aux figures avancées, puis ajuste au fil des séances.', 'The coach places you on a tier in each area, from beginner to advanced skills, then adjusts as you train.')}
          </Text>
          <QuizForm value={quiz} onChange={setQuiz} />
        </View>
      )}

      {step === 2 && (
        <View style={{ gap: space[4] }}>
          <Text weight="600">{t('Où t’entraînes-tu le plus souvent ?', 'Where do you train most often?')}</Text>
          <Segmented
            label={t('Lieu', 'Place')}
            value={kind}
            onChange={(k) => {
              setKind(k);
              setEquipment(KIND_DEFAULTS[k]);
            }}
            options={(Object.keys(KIND_LABEL) as Kind[]).map((k) => ({ value: k, label: KIND_LABEL[k] }))}
          />
          <Text weight="600">{t('Matériel disponible', 'Available equipment')}</Text>
          <Text variant="sm" color="textMuted">
            {t('Le programme n’utilisera que ce que tu coches. Tu pourras ajouter d’autres lieux plus tard.', 'The program only uses what you tick. You can add other places later.')}
          </Text>
          <Row wrap>
            {(allEquipment ?? []).map((e) => (
              <Chip key={e.id} label={e.name} selected={equipment.includes(e.id)} onPress={() => setEquipment(toggle(equipment, e.id))} />
            ))}
          </Row>
        </View>
      )}

      {step === 3 && (
        <View style={{ gap: space[4] }}>
          <Text weight="600">{t('Qu’est-ce qui te motive ?', 'What motivates you?')}</Text>
          <Text variant="sm" color="textMuted">
            {t('Choisis un ou plusieurs objectifs. Ils servent à suivre ta maîtrise et à orienter les conseils du coach.', 'Pick one or more goals. They track your mastery and steer the coach’s advice.')}
          </Text>
          <Row wrap>
            {(allObjectives ?? []).map((o) => (
              <Chip key={o.id} label={o.name} selected={objectives.includes(o.slug)} onPress={() => setObjectives(toggle(objectives, o.slug))} />
            ))}
          </Row>
        </View>
      )}

      <Row style={{ marginTop: space[5] }}>
        {step > 0 && <Button label={t('Retour', 'Back')} variant="secondary" onPress={() => setStep(step - 1)} style={{ flex: 1 }} />}
        {step < STEPS.length - 1 ? (
          <Button label={t('Continuer', 'Continue')} onPress={() => setStep(step + 1)} disabled={!canNext} style={{ flex: 2 }} />
        ) : (
          <Button label={t('Créer mon programme', 'Create my program')} onPress={finish} loading={saving} disabled={!canNext} style={{ flex: 2 }} />
        )}
      </Row>
    </Screen>
  );
}
