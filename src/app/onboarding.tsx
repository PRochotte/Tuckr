import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { QUIZ } from '@/coach/quiz';
import { useDb, useLoad, useProfile } from '@/data/hooks';
import { listEquipment, listObjectives } from '@/data/exercises';
import { completeOnboarding } from '@/data/profile';
import { WEEKDAY_LONG } from '@/data/util';
import { space, useTheme } from '@/theme/theme';
import { Button, Card, Chip, Field, Row, Screen, Segmented, Text } from '@/ui/primitives';

const STEPS = ['Profil', 'Niveau', 'Équipement', 'Objectifs'] as const;
type Kind = 'home' | 'gym' | 'park' | 'other';
const KIND_LABEL: Record<Kind, string> = { home: 'Maison', gym: 'Salle', park: 'Parc', other: 'Autre' };
const KIND_DEFAULTS: Record<Kind, string[]> = {
  home: ['eq.mat', 'eq.wall', 'eq.bench'],
  gym: ['eq.pullup-bar', 'eq.dip-bars', 'eq.bench', 'eq.dumbbells', 'eq.barbell', 'eq.bands', 'eq.mat', 'eq.box'],
  park: ['eq.pullup-bar', 'eq.dip-bars', 'eq.bench', 'eq.wall'],
  other: [],
};

function StepHeader({ step }: { step: number }) {
  const { colors } = useTheme();
  return (
    <View accessibilityLabel={`Étape ${step + 1} sur ${STEPS.length}, ${STEPS[step]}`} style={{ flexDirection: 'row', gap: space[2] }}>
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
  const [tiers, setTiers] = useState<Record<string, number>>({});
  const [kind, setKind] = useState<Kind>('home');
  const [equipment, setEquipment] = useState<string[]>(KIND_DEFAULTS.home);
  const [objectives, setObjectives] = useState<string[]>(['push-up', 'pull-up']);
  const [saving, setSaving] = useState(false);
  const { data: allEquipment } = useLoad(listEquipment);
  const { data: allObjectives } = useLoad(listObjectives);

  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const quizDone = QUIZ.every((q) => tiers[q.track] != null);
  const minutesNum = Number(minutes);
  const minutesError = !minutesNum || minutesNum < 10 || minutesNum > 180 ? 'Entre 10 et 180 minutes' : undefined;

  const canNext = [weekdays.length > 0 && !minutesError, quizDone, true, objectives.length > 0][step];

  async function finish() {
    setSaving(true);
    try {
      await completeOnboarding(db, {
        name,
        tiers,
        location: { name: KIND_LABEL[kind], kind, equipment },
        objectives,
        weekdays,
        minutes: minutesNum,
      });
      await refresh();
      router.replace('/');
    } catch (e) {
      Alert.alert('Impossible de créer le programme', (e as Error).message);
      setSaving(false);
    }
  }

  return (
    <Screen edges={['top', 'bottom']}>
      <Text variant="2xl" header>
        Démarrage rapide
      </Text>
      <StepHeader step={step} />

      {step === 0 && (
        <View style={{ gap: space[4] }}>
          <Text color="textMuted">Quelques réponses et ton premier programme est prêt. Tout reste sur ton téléphone.</Text>
          <Field label="Ton prénom (facultatif)" value={name} onChangeText={setName} placeholder="Prénom" />
          <Text weight="600">Quels jours veux-tu t’entraîner ?</Text>
          <Row wrap>
            {WEEKDAY_LONG.map((d, i) => (
              <Chip key={d} label={d} selected={weekdays.includes(i + 1)} onPress={() => setWeekdays(toggle(weekdays, i + 1))} />
            ))}
          </Row>
          <Field label="Durée d’une séance (minutes)" value={minutes} onChangeText={setMinutes} keyboardType="number-pad" error={minutesError} />
        </View>
      )}

      {step === 1 && (
        <View style={{ gap: space[4] }}>
          <Text color="textMuted">Réponds honnêtement : le coach te place sur un palier dans chaque domaine et ajuste ensuite au fil des séances.</Text>
          {QUIZ.map((q) => (
            <Card key={q.track}>
              <Text weight="600">{q.question}</Text>
              <View style={{ gap: space[2] }}>
                {q.answers.map((a) => (
                  <Chip key={a.label} label={a.label} selected={tiers[q.track] === a.tier} onPress={() => setTiers({ ...tiers, [q.track]: a.tier })} />
                ))}
              </View>
            </Card>
          ))}
        </View>
      )}

      {step === 2 && (
        <View style={{ gap: space[4] }}>
          <Text weight="600">Où t’entraînes-tu le plus souvent ?</Text>
          <Segmented
            label="Lieu"
            value={kind}
            onChange={(k) => {
              setKind(k);
              setEquipment(KIND_DEFAULTS[k]);
            }}
            options={(Object.keys(KIND_LABEL) as Kind[]).map((k) => ({ value: k, label: KIND_LABEL[k] }))}
          />
          <Text weight="600">Matériel disponible</Text>
          <Text variant="sm" color="textMuted">
            Le programme n’utilisera que ce que tu coches. Tu pourras ajouter d’autres lieux plus tard.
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
          <Text weight="600">Qu’est-ce qui te motive ?</Text>
          <Text variant="sm" color="textMuted">
            Choisis un ou plusieurs objectifs. Ils servent à suivre ta maîtrise et à orienter les conseils du coach.
          </Text>
          <Row wrap>
            {(allObjectives ?? []).map((o) => (
              <Chip key={o.id} label={o.name} selected={objectives.includes(o.slug)} onPress={() => setObjectives(toggle(objectives, o.slug))} />
            ))}
          </Row>
        </View>
      )}

      <Row style={{ marginTop: space[5] }}>
        {step > 0 && <Button label="Retour" variant="secondary" onPress={() => setStep(step - 1)} style={{ flex: 1 }} />}
        {step < STEPS.length - 1 ? (
          <Button label="Continuer" onPress={() => setStep(step + 1)} disabled={!canNext} style={{ flex: 2 }} />
        ) : (
          <Button label="Créer mon programme" onPress={finish} loading={saving} disabled={!canNext} style={{ flex: 2 }} />
        )}
      </Row>
      {step === 1 && !quizDone ? (
        <Text variant="sm" color="textMuted" center>
          Réponds aux {QUIZ.length} questions pour continuer.
        </Text>
      ) : null}
    </Screen>
  );
}
