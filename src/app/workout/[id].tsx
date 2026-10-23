import { router, Stack, useLocalSearchParams } from 'expo-router';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Speech from 'expo-speech';
import { Check, Info, Pause, Play, SkipForward } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Platform, View } from 'react-native';

import { useDb, useLoad, useProfile } from '@/data/hooks';
import { abandonWorkout, finishWorkout, getWorkout, logSet, type PlanItem } from '@/data/workouts';
import { SUPERSET_LABELS } from '@/data/routines';
import { rememberSummary } from '@/data/summaryCache';
import { radius, space, useTheme } from '@/theme/theme';
import { ExerciseFigure } from '@/ui/ExerciseFigure';
import { Button, Card, Chip, IconButton, NumberField, ProgressBar, Ring, Row, Screen, Stepper, Text } from '@/ui/primitives';

type Slot = { item: PlanItem; itemIndex: number; setNo: number; restAfter: number; superset: string | null };

// Order of sets: plain exercises do all their sets in a row; consecutive exercises sharing a superset
// group alternate set by set, with the inner rest inside a round and the normal rest after the round.
function buildSlots(plan: PlanItem[]): Slot[] {
  const out: Slot[] = [];
  let i = 0;
  while (i < plan.length) {
    const g = plan[i].superset_group;
    let j = i + 1;
    if (g != null) while (j < plan.length && plan[j].superset_group === g) j++;
    const run = plan.slice(i, j);
    if (run.length === 1) {
      const item = run[0];
      for (let s = 1; s <= item.sets_max; s++) out.push({ item, itemIndex: i, setNo: s, restAfter: item.rest_seconds, superset: null });
    } else {
      const rounds = Math.max(...run.map((r) => r.sets_max));
      const label = SUPERSET_LABELS[g!] ?? String(g);
      for (let s = 1; s <= rounds; s++) {
        const inRound = run.map((item, k) => ({ item, k })).filter(({ item }) => item.sets_max >= s);
        inRound.forEach(({ item, k }, idx) => {
          const last = idx === inRound.length - 1;
          out.push({ item, itemIndex: i + k, setNo: s, restAfter: last ? item.rest_seconds : (item.inner_rest_seconds ?? 0), superset: label });
        });
      }
    }
    i = j;
  }
  return out;
}

function loadLabel(it: PlanItem) {
  if (it.resistance === 'weight' && it.load_kg) return `+${it.load_kg} kg`;
  if (it.resistance === 'counterweight' && it.load_kg) return `aide ${it.load_kg} kg`;
  if (it.resistance === 'band') return 'avec élastique';
  return null;
}

const unitLabel = (u: 'reps' | 'seconds') => (u === 'seconds' ? 's' : 'rép.');

function confirm(title: string, body: string, ok: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${body}`));
  return new Promise((resolve) =>
    Alert.alert(title, body, [
      { text: 'Annuler', style: 'cancel', onPress: () => resolve(false) },
      { text: ok, style: 'destructive', onPress: () => resolve(true) },
    ]),
  );
}

// Keeps the screen on during a session. The wake lock can be refused (web, battery saver):
// the session still works, so failures are ignored.
function useScreenOn() {
  useEffect(() => {
    const tag = 'workout';
    let active = false;
    activateKeepAwakeAsync(tag)
      .then(() => {
        active = true;
      })
      .catch(() => {});
    return () => {
      if (active) deactivateKeepAwake(tag).catch(() => {});
    };
  }, []);
}

export default function Workout() {
  useScreenOn();
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDb();
  const { colors } = useTheme();
  const { profile } = useProfile();
  const { data, reload } = useLoad((d) => getWorkout(d, id), [id]);
  // value and hold timer belong to one set: keyed so they reset when the set changes
  const [edit, setEdit] = useState<{ key: string; value: number } | null>(null);
  const [rest, setRest] = useState<{ until: number; total: number } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [holdState, setHoldState] = useState<{ key: string; start: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const audio = (profile?.audio_autoplay ?? 1) === 1;
  const say = useCallback((t: string) => audio && Speech.speak(t, { language: 'fr-FR' }), [audio]);

  const slots: Slot[] = useMemo(() => buildSlots(data?.plan ?? []), [data?.plan]);
  const logged = useMemo(() => new Set((data?.sets ?? []).map((s) => `${s.exercise_id}#${s.set_no}`)), [data?.sets]);
  const current = slots.find((s) => !logged.has(`${s.item.exercise_id}#${s.setNo}`));
  const doneCount = slots.length - slots.filter((s) => !logged.has(`${s.item.exercise_id}#${s.setNo}`)).length;

  const currentKey = current ? `${current.item.exercise_id}#${current.setNo}` : 'done';
  const value = edit?.key === currentKey ? edit.value : (current?.item.next_target ?? 0);
  const setValue = (v: number) => setEdit({ key: currentKey, value: v });
  const hold = holdState?.key === currentKey ? holdState : null;
  const [rpeState, setRpeState] = useState<{ key: string; rpe: number } | null>(null);
  const rpe = rpeState?.key === currentKey ? rpeState.rpe : null;
  // load changed in the player sticks for the rest of that exercise's sets
  const [loadState, setLoadState] = useState<{ exercise: string; kg: number } | null>(null);
  const loaded = current?.item.resistance === 'weight' || current?.item.resistance === 'counterweight';
  const kg = current && loadState?.exercise === current.item.exercise_id ? loadState.kg : (current?.item.load_kg ?? 0);
  const setHold = (h: { start: number } | null) => setHoldState(h ? { key: currentKey, ...h } : null);

  // announce each new set once (speech is the external system this effect syncs with)
  const announced = useRef('');
  useEffect(() => {
    if (current && !rest && announced.current !== currentKey) {
      announced.current = currentKey;
      say(`${current.item.exercise_name}. Série ${current.setNo}. Objectif ${current.item.next_target} ${current.item.unit === 'seconds' ? 'secondes' : 'répétitions'}.`);
    }
  }, [currentKey, current, rest, say]);

  // one ticking clock for rest and timed holds; the rest ends from the tick itself
  const nextName = current?.item.exercise_name;
  useEffect(() => {
    if (!rest && !hold) return;
    let countdownSaid = false;
    const t = setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (!rest) return;
      const left = Math.ceil((rest.until - n) / 1000);
      if (left <= 3 && left > 0 && !countdownSaid) {
        countdownSaid = true;
        say('Trois, deux, un');
      }
      if (left <= 0) {
        setRest(null);
        if (nextName) say(`C’est reparti. ${nextName}.`);
      }
    }, 250);
    return () => clearInterval(t);
  }, [rest, hold, nextName, say]);

  const restLeft = rest ? Math.max(0, Math.ceil((rest.until - now) / 1000)) : 0;

  const holdSecs = hold ? Math.floor((now - hold.start) / 1000) : 0;

  async function validateSet() {
    if (!current) return;
    const v = hold ? holdSecs : value;
    setHold(null);
    await logSet(db, id, current.item, current.setNo, v, rpe, loaded ? kg : undefined);
    const nextSlot = slots[slots.indexOf(current) + 1];
    const restSecs = current.restAfter;
    await reload();
    if (nextSlot && restSecs > 0) {
      setRest({ until: Date.now() + restSecs * 1000, total: restSecs });
      say(`Repos, ${restSecs} secondes.`);
    }
  }

  async function finish() {
    if (current && !(await confirm('Terminer la séance ?', `Il reste ${slots.length - doneCount} séries. Seules les séries validées seront enregistrées.`, 'Terminer'))) return;
    setBusy(true);
    try {
      const summary = await finishWorkout(db, id);
      rememberSummary(id, summary);
      Speech.stop();
      router.replace(`/summary/${id}`);
    } catch (e) {
      setBusy(false);
      Alert.alert('Erreur', (e as Error).message);
    }
  }

  async function abandon() {
    if (!(await confirm('Abandonner la séance ?', 'Les séries déjà validées seront perdues pour la progression.', 'Abandonner'))) return;
    await abandonWorkout(db, id);
    Speech.stop();
    router.back();
  }

  if (!data) return <Screen>{null}</Screen>;
  if (data.session.status !== 'in_progress') {
    return (
      <Screen>
        <Text>Cette séance est terminée.</Text>
        <Button label="Voir le bilan" onPress={() => router.replace(`/summary/${id}`)} />
      </Screen>
    );
  }

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: data.session.routine_name, headerRight: () => <Button label="Abandonner" variant="ghost" size="sm" onPress={abandon} /> }} />
      <ProgressBar value={slots.length ? doneCount / slots.length : 0} label={`${doneCount} séries sur ${slots.length}`} />
      {data.deload ? (
        <Card tone="accent">
          <Text weight="700">Semaine de décharge (semaine {data.week})</Text>
          <Text variant="sm" color="textMuted">
            Moitié des séries, mêmes objectifs : laisse ton corps récupérer.
          </Text>
        </Card>
      ) : null}
      <Text variant="sm" color="textMuted">
        {doneCount}/{slots.length} séries
      </Text>

      {rest ? (
        <Card style={{ alignItems: 'center', paddingVertical: space[6] }}>
          <Text variant="sm" color="textMuted">
            Repos
          </Text>
          <Ring value={restLeft / rest.total} size={180} stroke={10} label={`Repos, ${restLeft} secondes restantes`}>
            <Text variant="timer">{restLeft}</Text>
          </Ring>
          {current ? <Text color="textMuted">Ensuite : {current.item.exercise_name}, série {current.setNo}</Text> : null}
          <Row>
            <Button label="+30 s" variant="secondary" onPress={() => setRest({ until: rest.until + 30000, total: rest.total + 30 })} />
            <Button label="Passer" onPress={() => setRest(null)} icon={<SkipForward color={colors.onAccent} size={18} />} />
          </Row>
        </Card>
      ) : current ? (
        <Card style={{ gap: space[4], paddingVertical: space[5] }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <ExerciseFigure key={current.item.exercise_id} exerciseId={current.item.exercise_id} size={76} animate label={current.item.exercise_name} />
            <View style={{ flex: 1 }}>
              <Text variant="sm" color="textMuted">
                {current.superset ? `Superset ${current.superset} · ` : ''}Exercice {current.itemIndex + 1}/{data.plan.length} · Série {current.setNo}/{current.item.sets_max}
              </Text>
              <Text variant="xl">{current.item.exercise_name}</Text>
            </View>
            <IconButton label="Voir l’exercice" icon={<Info color={colors.accent} size={22} />} onPress={() => router.push(`/exercise/${current.item.exercise_id}`)} />
          </Row>
          <Text color="textMuted">
            Objectif : {current.item.next_target} {unitLabel(current.item.unit)} · fourchette {current.item.target_min}–{current.item.target_max}
            {current.item.eccentric ? ' · descente lente' : ''}
            {!loaded && loadLabel(current.item) ? ` · ${loadLabel(current.item)}` : ''}
            {current.item.rpe_target ? ` · vise RPE ${current.item.rpe_target}` : ''}
          </Text>
          {current.item.style !== 'normal' ? (
            <Text variant="sm" weight="600" color="accentStrong">
              {current.item.style === 'explosive' ? 'Explosif : monte le plus vite possible, descends en contrôle.' : 'Pause : 2 secondes d’arrêt en bas, sans rebond.'}
            </Text>
          ) : null}
          {loaded ? (
            <NumberField
              label={current.item.resistance === 'weight' ? 'Lest pour cette série' : 'Aide pour cette série'}
              value={kg}
              onChange={(v) => setLoadState({ exercise: current.item.exercise_id, kg: v })}
              step={2.5}
              max={300}
              unit="kg"
            />
          ) : null}
          {current.item.notes ? (
            <Text variant="sm" color="textMuted">
              {current.item.notes}
            </Text>
          ) : null}

          {current.item.unit === 'seconds' ? (
            <View style={{ alignItems: 'center', gap: space[3] }}>
              {hold ? (
                <>
                  <Text variant="timer" color={holdSecs >= current.item.next_target ? 'success' : 'text'}>
                    {holdSecs}
                  </Text>
                  <Text variant="sm" color="textMuted">
                    secondes tenues
                  </Text>
                  <Button label="Stop" size="lg" onPress={validateSet} icon={<Pause color={colors.onAccent} size={20} />} style={{ alignSelf: 'stretch' }} />
                </>
              ) : (
                <>
                  <Stepper label="Durée" value={value} onChange={setValue} step={5} unit="secondes" />
                  <Row>
                    <Button label="Chrono" variant="secondary" onPress={() => setHold({ start: Date.now() })} icon={<Play color={colors.text} size={18} />} style={{ flex: 1 }} />
                    <Button label="Valider" onPress={validateSet} icon={<Check color={colors.onAccent} size={18} />} style={{ flex: 1 }} />
                  </Row>
                </>
              )}
            </View>
          ) : (
            <>
              <Stepper label="Répétitions" value={value} onChange={setValue} unit="répétitions" />
              <Button label="Valider la série" size="lg" onPress={validateSet} icon={<Check color={colors.onAccent} size={20} />} />
            </>
          )}
          {!hold ? (
            <View style={{ gap: space[1] }}>
              <Text variant="xs" color="textMuted">
                Effort ressenti (facultatif)
              </Text>
              <Row wrap gap={1}>
                {[6, 7, 8, 9, 10].map((r) => (
                  <Chip key={r} label={`RPE ${r}`} selected={rpe === r} onPress={() => setRpeState(rpe === r ? null : { key: currentKey, rpe: r })} />
                ))}
              </Row>
            </View>
          ) : null}
        </Card>
      ) : (
        <Card tone="accent" style={{ alignItems: 'center' }}>
          <Text variant="xl">Toutes les séries sont faites</Text>
          <Text color="textMuted">Termine pour enregistrer ta progression.</Text>
        </Card>
      )}

      <Button label="Terminer la séance" variant={current ? 'secondary' : 'primary'} size="lg" onPress={finish} loading={busy} />

      <View style={{ gap: space[2] }}>
        {data.plan.map((it, i) => {
          const n = data.sets.filter((s) => s.exercise_id === it.exercise_id).length;
          const active = current?.itemIndex === i;
          return (
            <View
              key={it.id}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: space[3],
                padding: space[3],
                borderRadius: radius.md,
                backgroundColor: active ? colors.accentSoft : colors.surface,
              }}>
              <Text weight={active ? '700' : '400'} style={{ flex: 1 }} numberOfLines={1}>
                {it.exercise_name}
              </Text>
              <Text variant="sm" color={n >= it.sets_max ? 'success' : 'textMuted'}>
                {n}/{it.sets_max} × {it.next_target} {unitLabel(it.unit)}
                {loadLabel(it) ? ` · ${loadLabel(it)}` : ''}
              </Text>
            </View>
          );
        })}
      </View>
    </Screen>
  );
}
