import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { useDb, useLoad } from '@/data/hooks';
import { BODY_KINDS, daysSinceTest, listMeasures, measureInfo, saveMeasures, TEST_EVERY_DAYS, TEST_KINDS, type MeasureKind } from '@/data/measures';
import { formatDay, localDate } from '@/data/util';
import { space } from '@/theme/theme';
import { DataTable } from '@/ui/charts';
import { Button, Card, NumberField, Screen, SectionTitle, Text } from '@/ui/primitives';
import { t } from '@/i18n';

const short = (date: string) => `${Number(date.slice(8))}/${Number(date.slice(5, 7))}`;

// Monthly test: max reps on the base movements, plus body weight and waist. Every value is optional.
export default function MonthlyTest() {
  const db = useDb();
  const { data } = useLoad(async (d) => ({
    rows: await listMeasures(d, [...TEST_KINDS, ...BODY_KINDS]),
    since: await daysSinceTest(d),
  }));
  const [values, setValues] = useState<Partial<Record<MeasureKind, number>>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // prefill with the last value of each, so only what changed needs touching
  const last = (k: MeasureKind) => [...(data?.rows ?? [])].reverse().find((r) => r.kind === k)?.value ?? 0;
  const value = (k: MeasureKind) => values[k] ?? last(k);
  const field = (k: MeasureKind) => {
    const info = measureInfo(k);
    return (
      <View key={k} style={{ gap: space[1] }}>
        <NumberField label={info.label} value={value(k)} onChange={(v) => setValues({ ...values, [k]: v })} step={info.step} max={info.max} unit={info.unit} />
        <Text variant="xs" color="textMuted">
          {info.how}
        </Text>
      </View>
    );
  };

  async function save() {
    setBusy(true);
    try {
      // only what was touched counts as measured today
      await saveMeasures(db, localDate(), values);
      router.back();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  const dates = [...new Set((data?.rows ?? []).map((r) => r.measured_on))].reverse().slice(0, 12);
  const kinds = [...TEST_KINDS, ...BODY_KINDS];

  return (
    <Screen edges={['bottom']}>
      <Card tone="accent">
        <Text weight="700">{t('Un test toutes les 4 semaines', 'One test every 4 weeks')}</Text>
        <Text variant="sm" color="textMuted">
          {data?.since == null
            ? t('Premier test : il sert de point de départ.', 'First test: it sets your starting point.')
            : data.since >= TEST_EVERY_DAYS
              ? t(`Dernier test il y a ${data.since} jours : c’est le moment.`, `Last test ${data.since} days ago: it is time.`)
              : t(`Dernier test il y a ${data.since} jours. Le prochain dans ${TEST_EVERY_DAYS - data.since} jours.`, `Last test ${data.since} days ago. Next one in ${TEST_EVERY_DAYS - data.since} days.`)}
        </Text>
        <Text variant="sm" color="textMuted">
          {t('Échauffe-toi bien, une seule série max par exercice, 3 minutes de repos entre chaque. Tu peux sauter ce que tu ne fais pas.', 'Warm up well, one max set per exercise, 3 minutes rest between them. Skip what you do not train.')}
        </Text>
      </Card>

      <SectionTitle>{t('Test', 'Test')}</SectionTitle>
      {TEST_KINDS.map(field)}
      <SectionTitle>{t('Corps', 'Body')}</SectionTitle>
      {BODY_KINDS.map(field)}

      {error ? (
        <Text variant="sm" color="danger" live>
          {error}
        </Text>
      ) : null}
      <Button label={t('Enregistrer', 'Save')} size="lg" loading={busy} disabled={!Object.keys(values).length} onPress={save} />

      {dates.length ? (
        <>
          <SectionTitle>{t('Historique', 'History')}</SectionTitle>
          <DataTable
            head={['Date', ...kinds.map((k) => `${measureInfo(k).label} (${measureInfo(k).unit})`)]}
            rows={dates.map((d) => [short(d), ...kinds.map((k) => (data?.rows ?? []).find((r) => r.measured_on === d && r.kind === k)?.value ?? '–')])}
          />
          <Text variant="xs" color="textMuted">
            {t(`Dernière mesure : ${formatDay(dates[0])}. Les courbes sont dans l’onglet Progrès.`, `Last measure: ${formatDay(dates[0])}. The charts are in the Progress tab.`)}
          </Text>
        </>
      ) : null}
    </Screen>
  );
}
