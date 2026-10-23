import { View } from 'react-native';

import { space } from '@/theme/theme';
import { Card, Chip, NumberField, Row, Text } from '@/ui/primitives';
import { levels, type QuizAnswers } from './quiz';
import { t } from '@/i18n';

function Levels({ label, options, value, onChange }: { label: string; options: readonly string[]; value: number; onChange: (v: number) => void }) {
  return (
    <View style={{ gap: space[1] }}>
      <Text variant="sm">{label}</Text>
      <Row wrap gap={1}>
        {options.map((o, i) => (
          <Chip key={o} label={o} selected={value === i} onPress={() => onChange(i)} />
        ))}
      </Row>
    </View>
  );
}

// The level check, shared by onboarding and the coach re-check. Real numbers, no ranges.
export function QuizForm({ value: a, onChange }: { value: QuizAnswers; onChange: (a: QuizAnswers) => void }) {
  const set = (patch: Partial<QuizAnswers>) => onChange({ ...a, ...patch });
  const LEVELS = levels();
  return (
    <View style={{ gap: space[3] }}>
      <Text color="textMuted">
        {t('Indique ton maximum actuel, en répétitions strictes et propres. Mets 0 si tu ne sais pas faire ou n’as jamais essayé.', 'Enter your current max, in strict, clean reps. Put 0 if you cannot do it or have never tried.')}
      </Text>

      <Card>
        <Text weight="700" header>
          {t('Tirage', 'Pull')}
        </Text>
        <NumberField label={t('Tractions d’affilée', 'Pull-ups in a row')} value={a.pullups} onChange={(pullups) => set({ pullups })} max={100} />
        {a.pullups === 0 ? <Levels label={t('Sans traction, tu…', 'Without a pull-up, you…')} options={LEVELS.hang} value={a.hang} onChange={(hang) => set({ hang })} /> : null}
        <NumberField label={t('Lest pour 5 tractions', 'Added weight for 5 pull-ups')} value={a.weightedPull} onChange={(weightedPull) => set({ weightedPull })} max={150} step={2.5} unit="kg" hint={t('Charge ajoutée avec laquelle tu fais 5 tractions propres. 0 si tu ne t’entraînes pas lesté.', 'Weight added for 5 clean pull-ups. 0 if you do not train weighted.')} />
        <NumberField label={t('Muscle-up d’affilée', 'Muscle-ups in a row')} value={a.muscleUps} onChange={(muscleUps) => set({ muscleUps })} max={50} />
      </Card>

      <Card>
        <Text weight="700" header>
          {t('Poussée', 'Push')}
        </Text>
        <NumberField label={t('Pompes d’affilée', 'Push-ups in a row')} value={a.pushups} onChange={(pushups) => set({ pushups })} max={200} />
        <Levels label={t('Pompes explosives', 'Explosive push-ups')} options={LEVELS.explosive} value={a.explosive} onChange={(explosive) => set({ explosive })} />
        <NumberField label={t('Dips d’affilée', 'Dips in a row')} value={a.dips} onChange={(dips) => set({ dips })} max={100} />
        <NumberField label={t('Lest pour 5 dips', 'Added weight for 5 dips')} value={a.weightedDip} onChange={(weightedDip) => set({ weightedDip })} max={200} step={2.5} unit="kg" />
      </Card>

      <Card>
        <Text weight="700" header>
          {t('Jambes et gainage', 'Legs and core')}
        </Text>
        <NumberField label={t('Squats d’affilée', 'Squats in a row')} value={a.squats} onChange={(squats) => set({ squats })} max={300} step={5} />
        <NumberField label={t('Pistol squats par jambe', 'Pistol squats per leg')} value={a.pistols} onChange={(pistols) => set({ pistols })} max={50} />
        <NumberField label={t('Planche sur les avant-bras', 'Forearm plank')} value={a.plank} onChange={(plank) => set({ plank })} max={600} step={10} unit="s" />
        <NumberField label="L-sit" value={a.lsit} onChange={(lsit) => set({ lsit })} max={120} step={5} unit="s" />
      </Card>

      <Card>
        <Text weight="700" header>
          {t('Équilibre', 'Balance')}
        </Text>
        <Levels label={t('Équilibre sur les mains', 'Handstand')} options={LEVELS.handstand} value={a.handstand} onChange={(handstand) => set({ handstand })} />
        <NumberField label={t('Pompes en équilibre au mur', 'Wall handstand push-ups')} value={a.hspuWall} onChange={(hspuWall) => set({ hspuWall })} max={50} />
      </Card>

      <Card>
        <Text weight="700" header>
          {t('Figures', 'Skills')}
        </Text>
        <Text variant="xs" color="textMuted">
          {t('Le niveau que tu tiens au moins 5 secondes proprement.', 'The level you can hold cleanly for at least 5 seconds.')}
        </Text>
        <Levels label="Front lever" options={LEVELS.frontLever} value={a.frontLever} onChange={(frontLever) => set({ frontLever })} />
        <Levels label="Planche" options={LEVELS.planche} value={a.planche} onChange={(planche) => set({ planche })} />
        <Levels label="Back lever" options={LEVELS.backLever} value={a.backLever} onChange={(backLever) => set({ backLever })} />
        <Levels label={t('Drapeau humain', 'Human flag')} options={LEVELS.flag} value={a.flag} onChange={(flag) => set({ flag })} />
      </Card>
    </View>
  );
}
