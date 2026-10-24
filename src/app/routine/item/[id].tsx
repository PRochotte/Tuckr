import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Switch, View } from 'react-native';

import { useDb, useLoad } from '@/data/hooks';
import { getItem, itemSummary, phaseHint, phaseLabel, SUPERSET_LABELS, updateItem, validateItem, type ItemFields } from '@/data/routines';
import { PHASES, type Phase } from '@/data/types';
import { space, useTheme } from '@/theme/theme';
import { Button, Card, Chip, Field, MiniStepper, Row, Screen, Segmented, SectionTitle, Text } from '@/ui/primitives';
import { t } from '@/i18n';

const RESTS = [30, 45, 60, 90, 120, 180];

// "Set parameters" for one exercise of a routine: every parameter the workout player uses.
export default function ItemEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDb();
  const { colors } = useTheme();
  const { data: item } = useLoad((d) => getItem(d, id), [id]);
  const [draft, setDraft] = useState<ItemFields | null>(null);
  const [loadText, setLoadText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!item) return <Screen>{null}</Screen>;

  const f: ItemFields = draft ?? {
    unit: item.unit,
    sets_min: item.sets_min,
    sets_max: item.sets_max,
    target_min: item.target_min,
    target_max: item.target_max,
    rest_seconds: item.rest_seconds,
    superset_group: item.superset_group,
    inner_rest_seconds: item.inner_rest_seconds,
    eccentric: item.eccentric,
    resistance: item.resistance,
    load_kg: item.load_kg,
    rpe_target: item.rpe_target,
    notes: item.notes,
    style: item.style ?? 'normal',
    phase: item.phase ?? 'strength',
  };
  const set = (patch: Partial<ItemFields>) => {
    const next = { ...f, ...patch };
    // keep min <= max while stepping either one
    if (patch.sets_min != null && next.sets_max < next.sets_min) next.sets_max = next.sets_min;
    if (patch.sets_max != null && next.sets_min > next.sets_max) next.sets_min = next.sets_max;
    if (patch.target_min != null && next.target_max < next.target_min) next.target_max = next.target_min;
    if (patch.target_max != null && next.target_min > next.target_max) next.target_min = next.target_max;
    setDraft(next);
    setError(null);
  };
  const unitWord = f.unit === 'seconds' ? 's' : t('rép.', 'reps');
  const step = f.unit === 'seconds' ? 5 : 1;
  const preview = validateItem(f);

  async function save() {
    setBusy(true);
    try {
      await updateItem(db, id, f);
      router.back();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: `${t('Réglages', 'Settings')} : ${item.exercise_name}` }} />
      <Card tone="accent">
        <Text variant="xs" color="accentStrong">
          {item.routine_name}
        </Text>
        <Text weight="700">{item.exercise_name}</Text>
        <Text variant="sm" color="textMuted">
          {itemSummary(f)}
        </Text>
      </Card>

      <SectionTitle>{t('Partie de la séance', 'Part of the session')}</SectionTitle>
      <Row wrap>
        {PHASES.map((p) => (
          <Chip key={p} label={phaseLabel(p)} selected={f.phase === p} onPress={() => set({ phase: p as Phase })} />
        ))}
      </Row>
      <Text variant="sm" color="textMuted">
        {phaseHint(f.phase)}
        {f.phase === 'warmup' || f.phase === 'cooldown'
          ? t(' Ces séries ne comptent ni pour la progression ni pour les records.', ' These sets count neither for progression nor for records.')
          : ''}
      </Text>

      <SectionTitle>{t('Mesure', 'Measure')}</SectionTitle>
      <Segmented
        label={t('Unité de mesure', 'Unit')}
        value={f.unit}
        onChange={(unit) =>
          set(
            unit === f.unit
              ? {}
              : unit === 'seconds'
                ? { unit, target_min: 20, target_max: 45 }
                : { unit, target_min: 6, target_max: 12 },
          )
        }
        options={[
          { value: 'reps', label: t('Répétitions', 'Reps') },
          { value: 'seconds', label: t('Secondes', 'Seconds') },
        ]}
      />

      <SectionTitle>{t('Séries', 'Sets')}</SectionTitle>
      <Row wrap style={{ gap: space[3] }}>
        <MiniStepper label="Min" value={f.sets_min} onChange={(v) => set({ sets_min: v })} min={1} max={20} />
        <MiniStepper label="Max" value={f.sets_max} onChange={(v) => set({ sets_max: v })} min={1} max={20} />
      </Row>
      <Text variant="xs" color="textMuted">
        {t('La progression ajoute une série jusqu’au maximum quand tu es en haut de la fourchette.', 'Progression adds a set, up to the maximum, when you are at the top of the range.')}
      </Text>

      <SectionTitle>{t('Objectif par série', 'Target per set')}</SectionTitle>
      <Row wrap style={{ gap: space[3] }}>
        <MiniStepper label="Min" value={f.target_min} onChange={(v) => set({ target_min: v })} min={1} max={999} step={step} unit={unitWord} />
        <MiniStepper label="Max" value={f.target_max} onChange={(v) => set({ target_max: v })} min={1} max={999} step={step} unit={unitWord} />
      </Row>
      <Text variant="xs" color="textMuted">
        {t('Tu commences en bas de la fourchette ; l’objectif monte d’un cran à chaque séance réussie.', 'You start at the bottom of the range; the target goes up a step after each successful session.')}
      </Text>

      <SectionTitle>{t('Repos après chaque série', 'Rest after each set')}</SectionTitle>
      <Row wrap>
        {RESTS.map((r) => (
          <Chip key={r} label={r < 60 ? `${r} s` : `${Math.floor(r / 60)} min${r % 60 ? ` ${r % 60}` : ''}`} selected={f.rest_seconds === r} onPress={() => set({ rest_seconds: r })} />
        ))}
      </Row>
      <MiniStepper label={t('Repos précis', 'Exact rest')} value={f.rest_seconds} onChange={(v) => set({ rest_seconds: v })} min={0} max={900} step={15} unit="s" />

      <SectionTitle>Superset</SectionTitle>
      <Text variant="xs" color="textMuted">
        {t('Les exercices qui se suivent avec la même lettre s’enchaînent série par série.', 'Consecutive exercises with the same letter alternate set by set.')}
      </Text>
      <Row wrap>
        <Chip label={t('Aucun', 'None')} selected={f.superset_group == null} onPress={() => set({ superset_group: null })} />
        {SUPERSET_LABELS.map((l, i) => (
          <Chip key={l} label={l} selected={f.superset_group === i} onPress={() => set({ superset_group: i, inner_rest_seconds: f.inner_rest_seconds ?? 0 })} />
        ))}
      </Row>
      {f.superset_group != null ? (
        <MiniStepper label={t('Repos avant l’exercice suivant du superset', 'Rest before the next exercise of the superset')} value={f.inner_rest_seconds ?? 0} onChange={(v) => set({ inner_rest_seconds: v })} min={0} max={300} step={5} unit="s" />
      ) : null}

      <SectionTitle>{t('Résistance ou aide', 'Resistance or assistance')}</SectionTitle>
      <Segmented
        label={t('Résistance', 'Resistance')}
        value={f.resistance}
        onChange={(resistance) => set({ resistance })}
        options={[
          { value: 'none', label: t('Aucune', 'None') },
          { value: 'weight', label: t('Lest', 'Weight') },
          { value: 'band', label: t('Élastique', 'Band') },
          { value: 'counterweight', label: t('Aide', 'Assist') },
        ]}
      />
      {f.resistance === 'weight' || f.resistance === 'counterweight' ? (
        <Field
          label={f.resistance === 'weight' ? t('Charge ajoutée (kg)', 'Added weight (kg)') : t('Aide / contrepoids (kg)', 'Assistance / counterweight (kg)')}
          keyboardType="decimal-pad"
          value={loadText ?? (f.load_kg != null ? String(f.load_kg) : '')}
          onChangeText={(txt) => {
            setLoadText(txt);
            const v = Number(txt.replace(',', '.'));
            set({ load_kg: txt.trim() && Number.isFinite(v) ? v : null });
          }}
          placeholder={t('Ex. 10', 'E.g. 10')}
        />
      ) : null}

      {f.resistance === 'weight' ? (
        <Text variant="xs" color="textMuted">
          {t('Quand tu atteins le haut de la fourchette deux séances de suite, la charge monte de 2,5 kg et les répétitions repartent du bas.', 'When you reach the top of the range two sessions in a row, the load goes up 2.5 kg and the reps start again from the bottom.')}
        </Text>
      ) : f.resistance === 'counterweight' ? (
        <Text variant="xs" color="textMuted">
          {t('Quand tu atteins le haut de la fourchette deux séances de suite, l’aide baisse de 2,5 kg.', 'When you reach the top of the range two sessions in a row, the assistance drops by 2.5 kg.')}
        </Text>
      ) : null}

      <SectionTitle>{t('Style d’exécution', 'Execution style')}</SectionTitle>
      <Segmented
        label={t('Style d’exécution', 'Execution style')}
        value={f.style}
        onChange={(style) => set({ style })}
        options={[
          { value: 'normal', label: t('Normal', 'Normal') },
          { value: 'explosive', label: t('Explosif', 'Explosive') },
          { value: 'pause', label: t('Pause', 'Pause') },
        ]}
      />
      <Text variant="xs" color="textMuted">
        {f.style === 'explosive'
          ? t('Phase de poussée ou de tirage le plus vite possible, descente contrôlée.', 'Push or pull phase as fast as possible, controlled lowering.')
          : f.style === 'pause'
            ? t('Deux secondes d’arrêt en bas de chaque répétition, sans rebond.', 'Two seconds still at the bottom of each rep, no bounce.')
            : t('Tempo habituel, contrôlé.', 'Usual tempo, controlled.')}
      </Text>

      <SectionTitle>{t('Options', 'Options')}</SectionTitle>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Text weight="600">{t('Excentrique', 'Eccentric')}</Text>
            <Text variant="sm" color="textMuted">
              {t('Descente lente et contrôlée (3 à 5 secondes).', 'Slow, controlled lowering (3 to 5 seconds).')}
            </Text>
          </View>
          <Switch
            accessibilityLabel={t('Excentrique', 'Eccentric')}
            value={!!f.eccentric}
            onValueChange={(v) => set({ eccentric: v ? 1 : 0 })}
            trackColor={{ true: colors.accent, false: colors.borderInput }}
            thumbColor={colors.surface}
            {...{ activeThumbColor: colors.surface }}
          />
        </Row>
      </Card>
      <Text weight="600">{t('Effort visé (RPE)', 'Target effort (RPE)')}</Text>
      <Text variant="xs" color="textMuted">
        {t('10 = impossible de faire une répétition de plus. Sert de repère pendant la séance.', '10 = not one more rep possible. A reference during the session.')}
      </Text>
      <Row wrap>
        <Chip label={t('Libre', 'Free')} selected={f.rpe_target == null} onPress={() => set({ rpe_target: null })} />
        {[6, 7, 8, 9].map((r) => (
          <Chip key={r} label={`RPE ${r}`} selected={f.rpe_target === r} onPress={() => set({ rpe_target: r })} />
        ))}
      </Row>
      <Field
        label={t('Note (facultatif)', 'Note (optional)')}
        value={f.notes ?? ''}
        onChangeText={(notes) => set({ notes })}
        placeholder={t('Ex. prise large, pieds sur une chaise', 'E.g. wide grip, feet on a chair')}
      />

      {error || preview ? (
        <Text color="danger" live>
          {error ?? preview}
        </Text>
      ) : null}
      <Button label={t('Enregistrer', 'Save')} size="lg" loading={busy} disabled={!!preview} onPress={save} />
    </Screen>
  );
}
