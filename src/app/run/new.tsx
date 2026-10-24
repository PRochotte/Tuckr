import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { useDb } from '@/data/hooks';
import { addRun, formatPace, RUN_KINDS, runKindLabel } from '@/data/runs';
import type { RunKind } from '@/data/types';
import { addDays, formatDay, localDate } from '@/data/util';
import { Button, Card, Chip, Field, NumberField, Row, Screen, SectionTitle, Text } from '@/ui/primitives';
import { t } from '@/i18n';
import { syncReminders } from '@/notify';

export default function NewRun() {
  const db = useDb();
  const params = useLocalSearchParams<{ kind?: string; km?: string; date?: string }>();
  const today = localDate();
  const [date, setDate] = useState(params.date || today);
  const [kind, setKind] = useState<RunKind>(RUN_KINDS.includes(params.kind as RunKind) ? (params.kind as RunKind) : 'easy');
  const [km, setKm] = useState(Number(params.km) || 5);
  const [minutes, setMinutes] = useState(30);
  const [seconds, setSeconds] = useState(0);
  const [rpe, setRpe] = useState<number | null>(null);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const duration = minutes * 60 + seconds;
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, -i));

  async function save() {
    setBusy(true);
    try {
      await addRun(db, { run_on: date, kind, distance_km: km, duration_s: duration, rpe, notes });
      // the next planned run (and its reminder) depends on this one
      await syncReminders(db);
      router.back();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <Screen edges={['bottom']}>
      <SectionTitle>{t('Jour', 'Day')}</SectionTitle>
      <Row wrap>
        {days.map((d, i) => (
          <Chip key={d} label={i === 0 ? t('Aujourd’hui', 'Today') : i === 1 ? t('Hier', 'Yesterday') : formatDay(d)} selected={date === d} onPress={() => setDate(d)} />
        ))}
      </Row>

      <SectionTitle>{t('Type', 'Type')}</SectionTitle>
      <Row wrap>
        {RUN_KINDS.map((k) => (
          <Chip key={k} label={runKindLabel(k)} selected={kind === k} onPress={() => setKind(k)} />
        ))}
      </Row>

      <SectionTitle>{t('Course', 'Run')}</SectionTitle>
      <NumberField label={t('Distance', 'Distance')} value={km} onChange={setKm} min={0.1} max={100} step={0.5} unit="km" />
      <NumberField label={t('Durée : minutes', 'Duration: minutes')} value={minutes} onChange={setMinutes} min={0} max={600} step={1} unit="min" />
      <NumberField label={t('Durée : secondes', 'Duration: seconds')} value={seconds} onChange={setSeconds} min={0} max={59} step={5} unit="s" />
      {km > 0 && duration > 0 ? (
        <Card tone="accent">
          <Text weight="700">{t('Allure', 'Pace')} : {formatPace(duration / km)}</Text>
        </Card>
      ) : null}

      <SectionTitle>{t('Effort ressenti (facultatif)', 'Perceived effort (optional)')}</SectionTitle>
      <Row wrap gap={1}>
        {[4, 5, 6, 7, 8, 9, 10].map((r) => (
          <Chip key={r} label={`RPE ${r}`} selected={rpe === r} onPress={() => setRpe(rpe === r ? null : r)} />
        ))}
      </Row>
      <Text variant="xs" color="textMuted">
        {t('Une sortie longue à 9 ou plus garde la même distance la semaine suivante.', 'A long run at 9 or more keeps the same distance the next week.')}
      </Text>

      <Field label={t('Note (facultatif)', 'Note (optional)')} value={notes} onChangeText={setNotes} placeholder={t('Ex. parcours vallonné', 'E.g. hilly route')} />
      {error ? (
        <Text color="danger" live>
          {error}
        </Text>
      ) : null}
      <Button label={t('Enregistrer', 'Save')} size="lg" loading={busy} onPress={save} />
    </Screen>
  );
}
