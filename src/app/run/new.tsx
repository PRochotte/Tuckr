import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { useDb, useLoad } from '@/data/hooks';
import { addRun, formatPace, RUN_KINDS, runKindLabel, WEATHER, weatherLabel } from '@/data/runs';
import type { RunKind, Weather } from '@/data/types';
import { addDays, formatDay, localDate } from '@/data/util';
import { runWeather, savedCity } from '@/data/weather';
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
  // figures from Strava or a watch: 0 means not noted
  const [elevation, setElevation] = useState(0);
  const [avgHr, setAvgHr] = useState(0);
  const [maxHr, setMaxHr] = useState(0);
  const [cadence, setCadence] = useState(0);
  const [calories, setCalories] = useState(0);
  const [weather, setWeather] = useState<Weather[]>([]);
  const [temp, setTemp] = useState<number | null>(null);
  const { data: lastCity } = useLoad((d) => savedCity(d));
  const [city, setCity] = useState<string | null>(null);
  const [hour, setHour] = useState(new Date().getHours());
  const [weatherMsg, setWeatherMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [fetching, setFetching] = useState(false);

  async function fillWeather() {
    setFetching(true);
    setWeatherMsg(null);
    try {
      const w = await runWeather(db, city ?? lastCity ?? '', date, hour);
      setWeather(w.weather);
      setTemp(w.temp_c);
      setWeatherMsg({ ok: true, text: t(`Météo à ${w.place} vers ${hour} h.`, `Weather in ${w.place} around ${hour}:00.`) });
    } catch (e) {
      setWeatherMsg({ ok: false, text: (e as Error).message });
    } finally {
      setFetching(false);
    }
  }
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const duration = minutes * 60 + seconds;
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, -i));

  async function save() {
    setBusy(true);
    try {
      await addRun(db, {
        run_on: date, kind, distance_km: km, duration_s: duration, rpe, notes,
        elevation_m: elevation, avg_hr: avgHr, max_hr: maxHr, cadence, calories, weather: weather.join(','), temp_c: temp,
      });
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
      <NumberField label={t('Durée : secondes', 'Duration: seconds')} value={seconds} onChange={setSeconds} min={0} max={59} step={1} unit="s" />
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

      <SectionTitle>{t('Depuis Strava ou ta montre (facultatif)', 'From Strava or your watch (optional)')}</SectionTitle>
      <Text variant="xs" color="textMuted">
        {t('Recopie ce que tu as. Laisse 0 pour ce que tu n’as pas.', 'Copy what you have. Leave 0 for what you do not.')}
      </Text>
      <NumberField label={t('Dénivelé positif', 'Elevation gain')} value={elevation} onChange={setElevation} max={5000} step={10} unit="m" />
      <NumberField label={t('Fréquence cardiaque moyenne', 'Average heart rate')} value={avgHr} onChange={setAvgHr} max={250} step={1} unit={t('bpm', 'bpm')} />
      <NumberField label={t('Fréquence cardiaque max', 'Max heart rate')} value={maxHr} onChange={setMaxHr} max={250} step={1} unit={t('bpm', 'bpm')} />
      <NumberField label={t('Cadence', 'Cadence')} value={cadence} onChange={setCadence} max={250} step={1} unit={t('pas/min', 'spm')} />
      <NumberField label={t('Calories', 'Calories')} value={calories} onChange={setCalories} max={5000} step={10} unit="kcal" />

      <SectionTitle>{t('Météo (facultatif)', 'Weather (optional)')}</SectionTitle>
      <Field label={t('Ville', 'City')} value={city ?? lastCity ?? ''} onChangeText={setCity} placeholder={t('Ex. Lyon', 'E.g. Lyon')} />
      <NumberField label={t('Heure de la course', 'Time of the run')} value={hour} onChange={setHour} min={0} max={23} step={1} unit="h" />
      <Button label={t('Remplir avec la météo du jour', 'Fill in the weather')} variant="secondary" size="sm" loading={fetching} onPress={fillWeather} />
      <Text variant="xs" color="textMuted">
        {t('Envoie seulement la ville, la date et l’heure au service gratuit Open-Meteo. Tu peux aussi cocher à la main.', 'Sends only the city, date and hour to the free Open-Meteo service. You can also tick by hand.')}
      </Text>
      {weatherMsg ? (
        <Text variant="sm" color={weatherMsg.ok ? 'success' : 'danger'} live>
          {weatherMsg.text}
        </Text>
      ) : null}
      <Row wrap gap={1}>
        {WEATHER.map((w) => (
          <Chip key={w} label={weatherLabel(w)} selected={weather.includes(w)} onPress={() => setWeather((cur) => (cur.includes(w) ? cur.filter((x) => x !== w) : [...cur, w]))} />
        ))}
      </Row>
      {temp == null ? (
        <Button label={t('Noter la température', 'Add the temperature')} variant="ghost" size="sm" onPress={() => setTemp(15)} />
      ) : (
        <NumberField label={t('Température', 'Temperature')} value={temp} onChange={setTemp} min={-40} max={60} step={1} unit="°C" />
      )}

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
