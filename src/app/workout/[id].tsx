import { router, Stack, useLocalSearchParams } from 'expo-router';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Speech from 'expo-speech';
import { Check, Info, Pause, Play, SkipForward } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Platform, Vibration, View } from 'react-native';

import { useDb, useLoad, useProfile } from '@/data/hooks';
import { abandonWorkout, finishWorkout, getWorkout, logSet, type PlanItem } from '@/data/workouts';
import { phaseLabel, SUPERSET_LABELS } from '@/data/routines';
import { rememberSummary } from '@/data/summaryCache';
import { radius, space, useTheme } from '@/theme/theme';
import { ExerciseFigure } from '@/ui/ExerciseFigure';
import { Button, Card, Chip, IconButton, NumberField, ProgressBar, Ring, Row, Screen, Stepper, Text } from '@/ui/primitives';
import { speechLang, t } from '@/i18n';
import { cancelNotification, scheduleRestEnd } from '@/notify';

type Slot = { item: PlanItem; itemIndex: number; setNo: number; restAfter: number; superset: string | null };

// Order of sets: plain exercises do all their sets in a row; consecutive exercises sharing a superset
// group alternate set by set, with the inner rest inside a round and the normal rest after the round.
function buildSlots(plan: PlanItem[]): Slot[] {
  const out: Slot[] = [];
  let i = 0;
  while (i < plan.length) {
    const g = plan[i].superset_group;
    let j = i + 1;
    if (g != null) while (j < plan.length && plan[j].superset_group === g && plan[j].phase === plan[i].phase) j++;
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
  if (it.resistance === 'counterweight' && it.load_kg) return t(`aide ${it.load_kg} kg`, `assist ${it.load_kg} kg`);
  if (it.resistance === 'band') return t('avec élastique', 'with band');
  return null;
}

const unitLabel = (u: 'reps' | 'seconds') => (u === 'seconds' ? 's' : t('rép.', 'reps'));

function confirm(title: string, body: string, ok: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${body}`));
  return new Promise((resolve) =>
    Alert.alert(title, body, [
      { text: t('Annuler', 'Cancel'), style: 'cancel', onPress: () => resolve(false) },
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
  // id of the scheduled "rest over" notification (see startRest)
  const restNote = useRef<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [holdState, setHoldState] = useState<{ key: string; start: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const audio = (profile?.audio_autoplay ?? 1) === 1;
  const say = useCallback((msg: string) => audio && Speech.speak(msg, { language: speechLang() }), [audio]);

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
  const announcedPhase = useRef<string | null>(null);
  useEffect(() => {
    if (current && !rest && announced.current !== currentKey) {
      announced.current = currentKey;
      const phase = current.item.phase ?? 'strength';
      const intro = announcedPhase.current !== phase ? `${phaseLabel(phase)}. ` : '';
      announcedPhase.current = phase;
      say(
        intro +
        t(
          `${current.item.exercise_name}. Série ${current.setNo}. Objectif ${current.item.next_target} ${current.item.unit === 'seconds' ? 'secondes' : 'répétitions'}.`,
          `${current.item.exercise_name}. Set ${current.setNo}. Target ${current.item.next_target} ${current.item.unit === 'seconds' ? 'seconds' : 'reps'}.`,
        ),
      );
    }
  }, [currentKey, current, rest, say]);

  // one ticking clock for rest and timed holds; the rest ends from the tick itself
  const nextName = current?.item.exercise_name;
  useEffect(() => {
    if (!rest && !hold) return;
    let countdownSaid = false;
    const timer = setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (!rest) return;
      const left = Math.ceil((rest.until - n) / 1000);
      if (left <= 3 && left > 0 && !countdownSaid) {
        countdownSaid = true;
        say(t('Trois, deux, un', 'Three, two, one'));
      }
      if (left <= 0) {
        setRest(null);
        restNote.current = null;
        if (Platform.OS !== 'web') Vibration.vibrate([0, 400, 200, 400]);
        if (nextName) say(t(`C’est reparti. ${nextName}.`, `Let’s go. ${nextName}.`));
      }
    }, 250);
    return () => clearInterval(timer);
  }, [rest, hold, nextName, say]);

  const restLeft = rest ? Math.max(0, Math.ceil((rest.until - now) / 1000)) : 0;

  // the scheduled "rest over" notification follows the on-screen rest: replaced on +30 s, cancelled on skip or exit
  const startRest = useCallback(async (until: number, total: number, next: string | null) => {
    setRest({ until, total });
    await cancelNotification(restNote.current);
    restNote.current = await scheduleRestEnd(Math.round((until - Date.now()) / 1000), next);
  }, []);
  const stopRest = useCallback(() => {
    setRest(null);
    cancelNotification(restNote.current);
    restNote.current = null;
  }, []);
  useEffect(() => () => void cancelNotification(restNote.current), []);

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
      startRest(Date.now() + restSecs * 1000, restSecs, nextSlot.item.exercise_name);
      say(t(`Repos, ${restSecs} secondes.`, `Rest, ${restSecs} seconds.`));
    }
  }

  async function finish() {
    const left = slots.length - doneCount;
    if (
      current &&
      !(await confirm(
        t('Terminer la séance ?', 'Finish the workout?'),
        t(`Il reste ${left} séries. Seules les séries validées seront enregistrées.`, `${left} sets left. Only the logged sets will be saved.`),
        t('Terminer', 'Finish'),
      ))
    )
      return;
    setBusy(true);
    try {
      stopRest();
      const summary = await finishWorkout(db, id);
      rememberSummary(id, summary);
      Speech.stop();
      router.replace(`/summary/${id}`);
    } catch (e) {
      setBusy(false);
      Alert.alert(t('Erreur', 'Error'), (e as Error).message);
    }
  }

  async function abandon() {
    if (!(await confirm(t('Abandonner la séance ?', 'Abandon the workout?'), t('Les séries déjà validées seront perdues pour la progression.', 'Sets already logged will not count towards progression.'), t('Abandonner', 'Abandon')))) return;
    stopRest();
    await abandonWorkout(db, id);
    Speech.stop();
    router.back();
  }

  if (!data) return <Screen>{null}</Screen>;
  if (data.session.status !== 'in_progress') {
    return (
      <Screen>
        <Text>{t('Cette séance est terminée.', 'This workout is finished.')}</Text>
        <Button label={t('Voir le bilan', 'See the summary')} onPress={() => router.replace(`/summary/${id}`)} />
      </Screen>
    );
  }

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: data.session.routine_name, headerRight: () => <Button label={t('Abandonner', 'Abandon')} variant="ghost" size="sm" onPress={abandon} /> }} />
      <ProgressBar value={slots.length ? doneCount / slots.length : 0} label={t(`${doneCount} séries sur ${slots.length}`, `${doneCount} of ${slots.length} sets`)} />
      {data.deload ? (
        <Card tone="accent">
          <Text weight="700">{t(`Semaine de décharge (semaine ${data.week})`, `Deload week (week ${data.week})`)}</Text>
          <Text variant="sm" color="textMuted">
            {t('Moitié des séries, mêmes objectifs : laisse ton corps récupérer.', 'Half the sets, same targets: let your body recover.')}
          </Text>
        </Card>
      ) : null}
      <Text variant="sm" color="textMuted">
        {doneCount}/{slots.length} {t('séries', 'sets')}
      </Text>

      {rest ? (
        <Card style={{ alignItems: 'center', paddingVertical: space[6] }}>
          <Text variant="sm" color="textMuted">
            {t('Repos', 'Rest')}
          </Text>
          <Ring value={restLeft / rest.total} size={180} stroke={10} label={t(`Repos, ${restLeft} secondes restantes`, `Rest, ${restLeft} seconds left`)}>
            <Text variant="timer">{restLeft}</Text>
          </Ring>
          {current ? <Text color="textMuted">{t(`Ensuite : ${current.item.exercise_name}, série ${current.setNo}`, `Next: ${current.item.exercise_name}, set ${current.setNo}`)}</Text> : null}
          <Row>
            <Button label="+30 s" variant="secondary" onPress={() => startRest(rest.until + 30000, rest.total + 30, current?.item.exercise_name ?? null)} />
            <Button label={t('Passer', 'Skip')} onPress={stopRest} icon={<SkipForward color={colors.onAccent} size={18} />} />
          </Row>
        </Card>
      ) : current ? (
        <Card style={{ gap: space[4], paddingVertical: space[5] }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <ExerciseFigure key={current.item.exercise_id} exerciseId={current.item.exercise_id} size={76} animate label={current.item.exercise_name} />
            <View style={{ flex: 1 }}>
              <Text variant="sm" color="textMuted">
                {phaseLabel(current.item.phase ?? 'strength')} · {current.superset ? `Superset ${current.superset} · ` : ''}
                {t('Exercice', 'Exercise')} {current.itemIndex + 1}/{data.plan.length} · {t('Série', 'Set')} {current.setNo}/{current.item.sets_max}
              </Text>
              <Text variant="xl">{current.item.exercise_name}</Text>
            </View>
            <IconButton label={t('Voir l’exercice', 'See the exercise')} icon={<Info color={colors.accent} size={22} />} onPress={() => router.push(`/exercise/${current.item.exercise_id}`)} />
          </Row>
          <Text color="textMuted">
            {t('Objectif', 'Target')} : {current.item.next_target} {unitLabel(current.item.unit)} · {t('fourchette', 'range')} {current.item.target_min}–{current.item.target_max}
            {current.item.eccentric ? t(' · descente lente', ' · slow lowering') : ''}
            {!loaded && loadLabel(current.item) ? ` · ${loadLabel(current.item)}` : ''}
            {current.item.rpe_target ? t(` · vise RPE ${current.item.rpe_target}`, ` · aim for RPE ${current.item.rpe_target}`) : ''}
          </Text>
          {current.item.style !== 'normal' ? (
            <Text variant="sm" weight="600" color="accentStrong">
              {current.item.style === 'explosive'
                ? t('Explosif : monte le plus vite possible, descends en contrôle.', 'Explosive: go up as fast as possible, lower under control.')
                : t('Pause : 2 secondes d’arrêt en bas, sans rebond.', 'Pause: 2 seconds still at the bottom, no bounce.')}
            </Text>
          ) : null}
          {loaded ? (
            <NumberField
              label={current.item.resistance === 'weight' ? t('Lest pour cette série', 'Load for this set') : t('Aide pour cette série', 'Assistance for this set')}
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
                    {t('secondes tenues', 'seconds held')}
                  </Text>
                  <Button label="Stop" size="lg" onPress={validateSet} icon={<Pause color={colors.onAccent} size={20} />} style={{ alignSelf: 'stretch' }} />
                </>
              ) : (
                <>
                  <Stepper label={t('Durée', 'Duration')} value={value} onChange={setValue} step={5} unit={t('secondes', 'seconds')} />
                  <Row>
                    <Button label={t('Chrono', 'Timer')} variant="secondary" onPress={() => setHold({ start: Date.now() })} icon={<Play color={colors.text} size={18} />} style={{ flex: 1 }} />
                    <Button label={t('Valider', 'Log')} onPress={validateSet} icon={<Check color={colors.onAccent} size={18} />} style={{ flex: 1 }} />
                  </Row>
                </>
              )}
            </View>
          ) : (
            <>
              <Stepper label={t('Répétitions', 'Reps')} value={value} onChange={setValue} unit={t('répétitions', 'reps')} />
              <Button label={t('Valider la série', 'Log the set')} size="lg" onPress={validateSet} icon={<Check color={colors.onAccent} size={20} />} />
            </>
          )}
          {!hold ? (
            <View style={{ gap: space[1] }}>
              <Text variant="xs" color="textMuted">
                {t('Effort ressenti (facultatif)', 'Perceived effort (optional)')}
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
          <Text variant="xl">{t('Toutes les séries sont faites', 'All sets are done')}</Text>
          <Text color="textMuted">{t('Termine pour enregistrer ta progression.', 'Finish to save your progress.')}</Text>
        </Card>
      )}

      <Button label={t('Terminer la séance', 'Finish the workout')} variant={current ? 'secondary' : 'primary'} size="lg" onPress={finish} loading={busy} />

      <View style={{ gap: space[2] }}>
        {data.plan.map((it, i) => {
          const n = data.sets.filter((s) => s.exercise_id === it.exercise_id).length;
          const active = current?.itemIndex === i;
          const heading = i === 0 || data.plan[i - 1].phase !== it.phase;
          return (
            <View key={it.id} style={{ gap: space[2] }}>
            {heading ? (
              <Text variant="xs" weight="700" color="textMuted" style={{ marginTop: i ? space[2] : 0 }}>
                {phaseLabel(it.phase ?? 'strength').toUpperCase()}
              </Text>
            ) : null}
            <View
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
            </View>
          );
        })}
      </View>
    </Screen>
  );
}
