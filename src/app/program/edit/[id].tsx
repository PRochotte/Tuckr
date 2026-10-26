import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Copy, Pencil, Plus, X } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Platform, View } from 'react-native';

import { copyDay, getProgram, removeSlot, saveProgramSettings, setProgramStatus, weekLoad } from '@/data/builder';
import { useDb, useLoad } from '@/data/hooks';
import { weekdayLong, weekdayShort } from '@/data/util';
import { radius, space, useTheme } from '@/theme/theme';
import { Button, Card, Chip, ColorPicker, Field, IconButton, programColor, Row, Screen, SectionTitle, Text } from '@/ui/primitives';
import { t } from '@/i18n';

const durations = (): { label: string; value: number | null }[] => [
  { label: t('4 sem.', '4 wk'), value: 4 },
  { label: t('6 sem.', '6 wk'), value: 6 },
  { label: t('8 sem.', '8 wk'), value: 8 },
  { label: t('12 sem.', '12 wk'), value: 12 },
  { label: t('Sans fin', 'Open-ended'), value: null },
];
const deloads = (): { label: string; value: number | null }[] => [
  { label: t('Aucune', 'None'), value: null },
  { label: t('Toutes les 4 sem.', 'Every 4 wk'), value: 4 },
  { label: t('Toutes les 6 sem.', 'Every 6 wk'), value: 6 },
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
      else Alert.alert(t('À compléter', 'Incomplete'), msg);
    }
  }

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: j.status === 'draft' ? t('Nouveau programme', 'New program') : t('Modifier le programme', 'Edit the program') }} />
      <Field label={t('Nom', 'Name')} value={s.name} onChangeText={(name) => set({ name })} error={s.name.trim() ? undefined : t('Donne un nom au programme', 'Give the program a name')} />
      <Text variant="sm" color="textMuted">
        {t('Couleur (repère dans le calendrier et les graphiques)', 'Colour (marker in the calendar and charts)')}
      </Text>
      <ColorPicker label={t('Couleur du programme', 'Program colour')} value={s.color} onChange={(color) => set({ color })} />

      <SectionTitle>{t('Jours et routines', 'Days and routines')}</SectionTitle>
      <Text variant="sm" color="textMuted">
        {t('Ajoute une ou plusieurs routines aux jours où ce programme revient chaque semaine.', 'Add one or more routines on the days this program repeats each week.')}
      </Text>
      {copyFrom != null ? (
        <Card tone="accent">
          <Text weight="600">{t(`Copier ${weekdayLong()[copyFrom - 1].toLowerCase()} vers…`, `Copy ${weekdayLong()[copyFrom - 1]} to…`)}</Text>
          <Row wrap>
            {[1, 2, 3, 4, 5, 6, 7]
              .filter((d) => d !== copyFrom)
              .map((d) => (
                <Chip
                  key={d}
                  label={weekdayLong()[d - 1]}
                  onPress={async () => {
                    await copyDay(db, id, copyFrom, [d]);
                    reload();
                  }}
                />
              ))}
          </Row>
          <Button label={t('Terminé', 'Done')} size="sm" variant="secondary" onPress={() => setCopyFrom(null)} />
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
                    {weekdayShort()[d - 1]}
                  </Text>
                </View>
                <Text weight="600">{weekdayLong()[d - 1]}</Text>
              </Row>
              <Row gap={1}>
                {daySlots.length ? <IconButton label={t(`Copier ${weekdayLong()[d - 1]} vers un autre jour`, `Copy ${weekdayLong()[d - 1]} to another day`)} icon={<Copy color={colors.textMuted} size={18} />} onPress={() => setCopyFrom(d)} /> : null}
                <IconButton label={t(`Ajouter une routine le ${weekdayLong()[d - 1]}`, `Add a routine on ${weekdayLong()[d - 1]}`)} filled icon={<Plus color={colors.accent} size={20} />} onPress={() => router.push(`/program/choose?program=${id}&day=${d}`)} />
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
                <IconButton label={`${t('Modifier', 'Edit')} ${slot.routine_name}`} icon={<Pencil color={colors.textMuted} size={18} />} onPress={() => router.push(`/routine/${slot.routine_id}`)} />
                <IconButton
                  label={t(`Retirer ${slot.routine_name} du ${weekdayLong()[d - 1]}`, `Remove ${slot.routine_name} from ${weekdayLong()[d - 1]}`)}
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
                {t('Repos', 'Rest')}
                {others.length ? ` · ${t('déjà prévu', 'already planned')} : ${others.map((o) => o.name).join(', ')}` : ''}
              </Text>
            ) : others.length ? (
              <Text variant="xs" color="warning">
                {t('Aussi ce jour-là', 'Also that day')} : {others.map((o) => o.name).join(', ')}
              </Text>
            ) : null}
          </Card>
        );
      })}

      <SectionTitle>{t('Durée', 'Length')}</SectionTitle>
      <Row wrap>
        {durations().map((o) => (
          <Chip key={o.label} label={o.label} selected={s.duration === o.value} onPress={() => set({ duration: o.value })} />
        ))}
      </Row>
      <SectionTitle>{t('Semaine de décharge', 'Deload week')}</SectionTitle>
      <Text variant="sm" color="textMuted">
        {t('Une semaine plus légère (moitié des séries) pour récupérer.', 'A lighter week (half the sets) to recover.')}
      </Text>
      <Row wrap>
        {deloads().map((o) => (
          <Chip key={o.label} label={o.label} selected={s.deload === o.value} onPress={() => set({ deload: o.value })} />
        ))}
      </Row>

      <View style={{ gap: space[2], marginTop: space[4] }}>
        {j.status !== 'active' ? (
          <Button label={t('Enregistrer et activer', 'Save and activate')} size="lg" loading={busy} disabled={!daysUsed.size || !s.name.trim()} onPress={() => save(true)} />
        ) : null}
        <Button label={j.status === 'active' ? t('Enregistrer', 'Save') : t('Enregistrer sans activer', 'Save without activating')} variant={j.status === 'active' ? 'primary' : 'secondary'} size="lg" loading={busy} onPress={() => save(false)} />
        {!daysUsed.size ? (
          <Text variant="sm" color="textMuted" center>
            {t('Ajoute au moins une routine sur un jour pour pouvoir activer le programme.', 'Add at least one routine on a day to be able to activate the program.')}
          </Text>
        ) : null}
      </View>
    </Screen>
  );
}
