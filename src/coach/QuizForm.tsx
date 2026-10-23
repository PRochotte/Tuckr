import { View } from 'react-native';

import { space } from '@/theme/theme';
import { Card, Chip, NumberField, Row, Text } from '@/ui/primitives';
import { LEVELS, type QuizAnswers } from './quiz';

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
  return (
    <View style={{ gap: space[3] }}>
      <Text color="textMuted">Indique ton maximum actuel, en répétitions strictes et propres. Mets 0 si tu ne sais pas faire ou n’as jamais essayé.</Text>

      <Card>
        <Text weight="700" header>
          Tirage
        </Text>
        <NumberField label="Tractions d’affilée" value={a.pullups} onChange={(pullups) => set({ pullups })} max={100} />
        {a.pullups === 0 ? <Levels label="Sans traction, tu…" options={LEVELS.hang} value={a.hang} onChange={(hang) => set({ hang })} /> : null}
        <NumberField label="Lest pour 5 tractions" value={a.weightedPull} onChange={(weightedPull) => set({ weightedPull })} max={150} step={2.5} unit="kg" hint="Charge ajoutée avec laquelle tu fais 5 tractions propres. 0 si tu ne t’entraînes pas lesté." />
        <NumberField label="Muscle-up d’affilée" value={a.muscleUps} onChange={(muscleUps) => set({ muscleUps })} max={50} />
      </Card>

      <Card>
        <Text weight="700" header>
          Poussée
        </Text>
        <NumberField label="Pompes d’affilée" value={a.pushups} onChange={(pushups) => set({ pushups })} max={200} />
        <Levels label="Pompes explosives" options={LEVELS.explosive} value={a.explosive} onChange={(explosive) => set({ explosive })} />
        <NumberField label="Dips d’affilée" value={a.dips} onChange={(dips) => set({ dips })} max={100} />
        <NumberField label="Lest pour 5 dips" value={a.weightedDip} onChange={(weightedDip) => set({ weightedDip })} max={200} step={2.5} unit="kg" />
      </Card>

      <Card>
        <Text weight="700" header>
          Jambes et gainage
        </Text>
        <NumberField label="Squats d’affilée" value={a.squats} onChange={(squats) => set({ squats })} max={300} step={5} />
        <NumberField label="Pistol squats par jambe" value={a.pistols} onChange={(pistols) => set({ pistols })} max={50} />
        <NumberField label="Planche sur les avant-bras" value={a.plank} onChange={(plank) => set({ plank })} max={600} step={10} unit="s" />
        <NumberField label="L-sit" value={a.lsit} onChange={(lsit) => set({ lsit })} max={120} step={5} unit="s" />
      </Card>

      <Card>
        <Text weight="700" header>
          Équilibre
        </Text>
        <Levels label="Équilibre sur les mains" options={LEVELS.handstand} value={a.handstand} onChange={(handstand) => set({ handstand })} />
        <NumberField label="Pompes en équilibre au mur" value={a.hspuWall} onChange={(hspuWall) => set({ hspuWall })} max={50} />
      </Card>

      <Card>
        <Text weight="700" header>
          Figures
        </Text>
        <Text variant="xs" color="textMuted">
          Le niveau que tu tiens au moins 5 secondes proprement.
        </Text>
        <Levels label="Front lever" options={LEVELS.frontLever} value={a.frontLever} onChange={(frontLever) => set({ frontLever })} />
        <Levels label="Planche" options={LEVELS.planche} value={a.planche} onChange={(planche) => set({ planche })} />
        <Levels label="Back lever" options={LEVELS.backLever} value={a.backLever} onChange={(backLever) => set({ backLever })} />
        <Levels label="Drapeau humain" options={LEVELS.flag} value={a.flag} onChange={(flag) => set({ flag })} />
      </Card>
    </View>
  );
}
