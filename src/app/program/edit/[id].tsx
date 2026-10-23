import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Copy, Pencil, Plus, X } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Platform, View } from 'react-native';

import { copyDay, getProgram, removeSlot, saveProgramSettings, setProgramStatus, weekLoad } from '@/data/builder';
import { useDb, useLoad } from '@/data/hooks';
import { WEEKDAY_LONG, WEEKDAY_SHORT } from '@/data/util';
import { radius, space, useTheme } from '@/theme/theme';
import { Button, Card, Chip, ColorPicker, Field, IconButton, programColor, Row, Screen, SectionTitle, Text } from '@/ui/primitives';

const DURATIONS: { label: string; value: number | null }[] = [
  { label: '4 sem.', value: 4 },
  { label: '8 sem.', value: 8 },
  { label: '12 sem.', value: 12 },
  { label: 'Sans fin', value: null },
];
const DELOADS: { label: string; value: number | null }[] = [
  { label: 'Aucune', value: null },
  { label: 'Toutes les 4 sem.', value: 4 },
  { label: 'Toutes les 6 sem.', value: 6 },
];

export default function ProgramBuilder() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDb();
  const { colors, scheme } = useTheme();
  const { data, reload } = useLoad(async (d) => ({ ...(await getProgram(d, id)), others: await weekLoad(d, id) }), [id]);
  // local edits of the settings; null = not touched yet, fall back to what is stored
  const [draft, setDraft] = useState<{ name: string; color: string; duration: number | null; deload: number | null } | null>(null);
  const [copyFrom, setCopyFrom] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const j = data?.journey;
  if (!j) return <Screen>{null}</Screen>;
  const s = draft ?? { name: j.name, color: j.color ?? 'blue', duration: j.duration_weeks, deload: j.deload_every_weeks };
  const set = (patch: Partial<typeof s>) => setDraft({ ...s, ...patch });
  const slots = data?.slots ?? [];
  const daysUsed = new Set(slots.map((x) => x.day_key));

  async function save(activate: boolean) {
    setBusy(true);
    try {
      await saveProgramSettings(db, id, { name: s.name, color: s.color, duration_weeks: s.duration, deload_every_weeks: s.deload });
      if (activate) await setProgramStatus(db, id, 'active');
      router.replace(`/program/${id}`);
    } catch (e) {
      setBusy(false);
      const msg = (e as Error).message;
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('À compléter', msg);
    }
  }

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: j.status === 'draft' ? 'Nouveau programme' : 'Modifier le programme' }} />
      <Field label="Nom" value={s.name} onChangeText={(name) => set({ name })} error={s.name.trim() ? undefined : 'Donne un nom au programme'} />
      <Text variant="sm" color="textMuted">
        Couleur (repère dans le calendrier et les graphiques)
      </Text>
      <ColorPicker label="Couleur du programme" value={s.color} onChange={(color) => set({ color })} />

      <SectionTitle>Jours et routines</SectionTitle>
      <Text variant="sm" color="textMuted">
        Ajoute une ou plusieurs routines aux jours où ce programme revient chaque semaine.
      </Text>
      {copyFrom != null ? (
        <Card tone="accent">
          <Text weight="600">Copier {WEEKDAY_LONG[copyFrom - 1].toLowerCase()} vers…</Text>
          <Row wrap>
            {[1, 2, 3, 4, 5, 6, 7]
              .filter((d) => d !== copyFrom)
              .map((d) => (
                <Chip
                  key={d}
                  label={WEEKDAY_LONG[d - 1]}
                  onPress={async () => {
                    await copyDay(db, id, copyFrom, [d]);
                    reload();
                  }}
                />
              ))}
          </Row>
          <Button label="Terminé" size="sm" variant="secondary" onPress={() => setCopyFrom(null)} />
        </Card>
      ) : null}
      {[1, 2, 3, 4, 5, 6, 7].map((d) => {
        const daySlots = slots.filter((x) => x.day_key === d);
        const others = (data?.others ?? []).filter((o) => o.day_key === d);
        return (
          <Card key={d} style={{ gap: space[2], paddingVertical: space[3] }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Row>
                <View
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: radius.pill,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: daySlots.length ? programColor(s.color, scheme) : colors.surface2,
                  }}>
                  <Text variant="sm" weight="700" color={daySlots.length ? 'onAccent' : 'textMuted'}>
                    {WEEKDAY_SHORT[d - 1]}
                  </Text>
                </View>
                <Text weight="600">{WEEKDAY_LONG[d - 1]}</Text>
              </Row>
              <Row gap={1}>
                {daySlots.length ? <IconButton label={`Copier ${WEEKDAY_LONG[d - 1]} vers un autre jour`} icon={<Copy color={colors.textMuted} size={18} />} onPress={() => setCopyFrom(d)} /> : null}
                <IconButton label={`Ajouter une routine le ${WEEKDAY_LONG[d - 1]}`} filled icon={<Plus color={colors.accent} size={20} />} onPress={() => router.push(`/program/choose?program=${id}&day=${d}`)} />
              </Row>
            </Row>
            {daySlots.map((slot) => (
              <Row key={slot.id} style={{ backgroundColor: colors.surface2, borderRadius: radius.md, paddingLeft: space[3] }}>
                <View style={{ flex: 1, paddingVertical: space[2] }}>
                  <Text weight="600" numberOfLines={1}>
                    {slot.routine_name}
                  </Text>
                  {slot.est_minutes ? (
                    <Text variant="xs" color="textMuted">
                      ~{slot.est_minutes} min
                    </Text>
                  ) : null}
                </View>
                <IconButton label={`Modifier ${slot.routine_name}`} icon={<Pencil color={colors.textMuted} size={18} />} onPress={() => router.push(`/routine/${slot.routine_id}`)} />
                <IconButton
                  label={`Retirer ${slot.routine_name} du ${WEEKDAY_LONG[d - 1]}`}
                  icon={<X color={colors.textMuted} size={18} />}
                  onPress={async () => {
                    await removeSlot(db, slot.id);
                    reload();
                  }}
                />
              </Row>
            ))}
            {!daySlots.length ? (
              <Text variant="xs" color="textMuted">
                Repos{others.length ? ` · déjà prévu : ${others.map((o) => o.name).join(', ')}` : ''}
              </Text>
            ) : others.length ? (
              <Text variant="xs" color="warning">
                Aussi ce jour-là : {others.map((o) => o.name).join(', ')}
              </Text>
            ) : null}
          </Card>
        );
      })}

      <SectionTitle>Durée</SectionTitle>
      <Row wrap>
        {DURATIONS.map((o) => (
          <Chip key={o.label} label={o.label} selected={s.duration === o.value} onPress={() => set({ duration: o.value })} />
        ))}
      </Row>
      <SectionTitle>Semaine de décharge</SectionTitle>
      <Text variant="sm" color="textMuted">
        Une semaine plus légère (moitié des séries) pour récupérer.
      </Text>
      <Row wrap>
        {DELOADS.map((o) => (
          <Chip key={o.label} label={o.label} selected={s.deload === o.value} onPress={() => set({ deload: o.value })} />
        ))}
      </Row>

      <View style={{ gap: space[2], marginTop: space[4] }}>
        {j.status !== 'active' ? (
          <Button label="Enregistrer et activer" size="lg" loading={busy} disabled={!daysUsed.size || !s.name.trim()} onPress={() => save(true)} />
        ) : null}
        <Button label={j.status === 'active' ? 'Enregistrer' : 'Enregistrer sans activer'} variant={j.status === 'active' ? 'primary' : 'secondary'} size="lg" loading={busy} onPress={() => save(false)} />
        {!daysUsed.size ? (
          <Text variant="sm" color="textMuted" center>
            Ajoute au moins une routine sur un jour pour pouvoir activer le programme.
          </Text>
        ) : null}
      </View>
    </Screen>
  );
}
