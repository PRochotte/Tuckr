import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Switch, View } from 'react-native';

import { useDb, useLoad } from '@/data/hooks';
import { getItem, itemSummary, SUPERSET_LABELS, updateItem, validateItem, type ItemFields } from '@/data/routines';
import { space, useTheme } from '@/theme/theme';
import { Button, Card, Chip, Field, MiniStepper, Row, Screen, Segmented, SectionTitle, Text } from '@/ui/primitives';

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
  const unitWord = f.unit === 'seconds' ? 's' : 'rép.';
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
      <Stack.Screen options={{ title: `Réglages : ${item.exercise_name}` }} />
      <Card tone="accent">
        <Text variant="xs" color="accentStrong">
          {item.routine_name}
        </Text>
        <Text weight="700">{item.exercise_name}</Text>
        <Text variant="sm" color="textMuted">
          {itemSummary(f)}
        </Text>
      </Card>

      <SectionTitle>Mesure</SectionTitle>
      <Segmented
        label="Unité de mesure"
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
          { value: 'reps', label: 'Répétitions' },
          { value: 'seconds', label: 'Secondes' },
        ]}
      />

      <SectionTitle>Séries</SectionTitle>
      <Row wrap style={{ gap: space[3] }}>
        <MiniStepper label="Min" value={f.sets_min} onChange={(v) => set({ sets_min: v })} min={1} max={20} />
        <MiniStepper label="Max" value={f.sets_max} onChange={(v) => set({ sets_max: v })} min={1} max={20} />
      </Row>
      <Text variant="xs" color="textMuted">
        La progression ajoute une série jusqu’au maximum quand tu es en haut de la fourchette.
      </Text>

      <SectionTitle>Objectif par série</SectionTitle>
      <Row wrap style={{ gap: space[3] }}>
        <MiniStepper label="Min" value={f.target_min} onChange={(v) => set({ target_min: v })} min={1} max={999} step={step} unit={unitWord} />
        <MiniStepper label="Max" value={f.target_max} onChange={(v) => set({ target_max: v })} min={1} max={999} step={step} unit={unitWord} />
      </Row>
      <Text variant="xs" color="textMuted">
        Tu commences en bas de la fourchette ; l’objectif monte d’un cran à chaque séance réussie.
      </Text>

      <SectionTitle>Repos après chaque série</SectionTitle>
      <Row wrap>
        {RESTS.map((r) => (
          <Chip key={r} label={r < 60 ? `${r} s` : `${Math.floor(r / 60)} min${r % 60 ? ` ${r % 60}` : ''}`} selected={f.rest_seconds === r} onPress={() => set({ rest_seconds: r })} />
        ))}
      </Row>
      <MiniStepper label="Repos précis" value={f.rest_seconds} onChange={(v) => set({ rest_seconds: v })} min={0} max={900} step={15} unit="s" />

      <SectionTitle>Superset</SectionTitle>
      <Text variant="xs" color="textMuted">
        Les exercices qui se suivent avec la même lettre s’enchaînent série par série.
      </Text>
      <Row wrap>
        <Chip label="Aucun" selected={f.superset_group == null} onPress={() => set({ superset_group: null })} />
        {SUPERSET_LABELS.map((l, i) => (
          <Chip key={l} label={l} selected={f.superset_group === i} onPress={() => set({ superset_group: i, inner_rest_seconds: f.inner_rest_seconds ?? 0 })} />
        ))}
      </Row>
      {f.superset_group != null ? (
        <MiniStepper label="Repos avant l’exercice suivant du superset" value={f.inner_rest_seconds ?? 0} onChange={(v) => set({ inner_rest_seconds: v })} min={0} max={300} step={5} unit="s" />
      ) : null}

      <SectionTitle>Résistance ou aide</SectionTitle>
      <Segmented
        label="Résistance"
        value={f.resistance}
        onChange={(resistance) => set({ resistance })}
        options={[
          { value: 'none', label: 'Aucune' },
          { value: 'weight', label: 'Lest' },
          { value: 'band', label: 'Élastique' },
          { value: 'counterweight', label: 'Aide' },
        ]}
      />
      {f.resistance === 'weight' || f.resistance === 'counterweight' ? (
        <Field
          label={f.resistance === 'weight' ? 'Charge ajoutée (kg)' : 'Aide / contrepoids (kg)'}
          keyboardType="decimal-pad"
          value={loadText ?? (f.load_kg != null ? String(f.load_kg) : '')}
          onChangeText={(t) => {
            setLoadText(t);
            const v = Number(t.replace(',', '.'));
            set({ load_kg: t.trim() && Number.isFinite(v) ? v : null });
          }}
          placeholder="Ex. 10"
        />
      ) : null}

      {f.resistance === 'weight' ? (
        <Text variant="xs" color="textMuted">
          Quand tu atteins le haut de la fourchette deux séances de suite, la charge monte de 2,5 kg et les répétitions repartent du bas.
        </Text>
      ) : f.resistance === 'counterweight' ? (
        <Text variant="xs" color="textMuted">
          Quand tu atteins le haut de la fourchette deux séances de suite, l’aide baisse de 2,5 kg.
        </Text>
      ) : null}

      <SectionTitle>Style d’exécution</SectionTitle>
      <Segmented
        label="Style d’exécution"
        value={f.style}
        onChange={(style) => set({ style })}
        options={[
          { value: 'normal', label: 'Normal' },
          { value: 'explosive', label: 'Explosif' },
          { value: 'pause', label: 'Pause' },
        ]}
      />
      <Text variant="xs" color="textMuted">
        {f.style === 'explosive'
          ? 'Phase de poussée ou de tirage le plus vite possible, descente contrôlée.'
          : f.style === 'pause'
            ? 'Deux secondes d’arrêt en bas de chaque répétition, sans rebond.'
            : 'Tempo habituel, contrôlé.'}
      </Text>

      <SectionTitle>Options</SectionTitle>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Text weight="600">Excentrique</Text>
            <Text variant="sm" color="textMuted">
              Descente lente et contrôlée (3 à 5 secondes).
            </Text>
          </View>
          <Switch
            accessibilityLabel="Excentrique"
            value={!!f.eccentric}
            onValueChange={(v) => set({ eccentric: v ? 1 : 0 })}
            trackColor={{ true: colors.accent, false: colors.borderInput }}
            thumbColor={colors.surface}
            {...{ activeThumbColor: colors.surface }}
          />
        </Row>
      </Card>
      <Text weight="600">Effort visé (RPE)</Text>
      <Text variant="xs" color="textMuted">
        10 = impossible de faire une répétition de plus. Sert de repère pendant la séance.
      </Text>
      <Row wrap>
        <Chip label="Libre" selected={f.rpe_target == null} onPress={() => set({ rpe_target: null })} />
        {[6, 7, 8, 9].map((r) => (
          <Chip key={r} label={`RPE ${r}`} selected={f.rpe_target === r} onPress={() => set({ rpe_target: r })} />
        ))}
      </Row>
      <Field label="Note (facultatif)" value={f.notes ?? ''} onChangeText={(notes) => set({ notes })} placeholder="Ex. prise large, pieds sur une chaise" />

      {error || preview ? (
        <Text color="danger" live>
          {error ?? preview}
        </Text>
      ) : null}
      <Button label="Enregistrer" size="lg" loading={busy} disabled={!!preview} onPress={save} />
    </Screen>
  );
}
