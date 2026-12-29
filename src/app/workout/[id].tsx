import { router, Stack, useLocalSearchParams } from 'expo-router';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Speech from 'expo-speech';
import { Check, Info, Pause, Play, Plus, Repeat, SkipForward, Timer, X } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Platform, Vibration, View } from 'react-native';

import { useDb, useLoad, useProfile } from '@/data/hooks';
import { lastValue } from '@/data/measures';
import {
  abandonWorkout,
  addSetInWorkout,
  finishWorkout,
  getWorkout,
  hasEdits,
  isMainPhase,
  keepEditsInRoutine,
  modInWorkout,
  type ItemMod,
  saveSessionAsRoutine,
  logSet,
  pyramidLadder,
  skipInWorkout,
  startClock,
  type PlanItem,
  setTarget,
  targetsLabel,
} from '@/data/workouts';
import type { RoutineFormat } from '@/data/types';
import { phaseLabel, SUPERSET_LABELS } from '@/data/routines';
import { radius, space, useTheme } from '@/theme/theme';
import { ExerciseFigure } from '@/ui/ExerciseFigure';
import { Button, Card, Chip, IconButton, NumberField, ProgressBar, Ring, Row, Screen, Stepper, Text } from '@/ui/primitives';
import { formatDay, localDate } from '@/data/util';
import { t } from '@/i18n';
import { cue, speak } from '@/voice';
import { cancelNotification, scheduleRestEnd } from '@/notify';

// target: reps or seconds asked for this set (a pyramid changes it set by set); minute: EMOM minute; round: AMRAP round
type Slot = { item: PlanItem; itemIndex: number; setNo: number; restAfter: number; superset: string | null; target: number; minute?: number; round?: number };
type Indexed = { item: PlanItem; i: number };

// Classic sets: plain exercises do all their sets in a row; consecutive exercises sharing a superset
// group alternate set by set, with the inner rest inside a round and the normal rest after the round.
function setSlots(list: Indexed[]): Slot[] {
  const out: Slot[] = [];
  let a = 0;
  while (a < list.length) {
    const g = list[a].item.superset_group;
    let b = a + 1;
    if (g != null) while (b < list.length && list[b].item.superset_group === g && list[b].item.phase === list[a].item.phase) b++;
    const run = list.slice(a, b);
    if (run.length === 1) {
      const { item, i } = run[0];
      for (let s = 1; s <= item.sets_max; s++) out.push({ item, itemIndex: i, setNo: s, restAfter: item.rest_seconds, superset: null, target: setTarget(item, s) });
    } else {
      const rounds = Math.max(...run.map((r) => r.item.sets_max));
      const label = SUPERSET_LABELS[g!] ?? String(g);
      for (let s = 1; s <= rounds; s++) {
        const inRound = run.filter(({ item }) => item.sets_max >= s);
        inRound.forEach(({ item, i }, idx) => {
          const last = idx === inRound.length - 1;
          out.push({ item, itemIndex: i, setNo: s, restAfter: last ? item.rest_seconds : (item.inner_rest_seconds ?? 0), superset: label, target: setTarget(item, s) });
        });
      }
    }
    a = b;
  }
  return out;
}

// Warm-up and cool-down always run as sets; the format shapes the technique and main work.
function buildSlots(plan: PlanItem[], format: RoutineFormat): Slot[] {
  const all = plan.map((item, i) => ({ item, i }));
  const main = all.filter((x) => isMainPhase(x.item.phase));
  if (format === 'sets' || !main.length) return setSlots(all);
  const mid: Slot[] = [];
  if (format === 'emom') {
    // one exercise per minute, in turn; the minute number fixes when the next one starts
    const count = new Map<number, number>();
    const total = main.reduce((n, x) => n + x.item.sets_max, 0);
    for (let m = 1, k = 0; k < total && m <= total * 2; m++) {
      const { item, i } = main[(m - 1) % main.length];
      const n = (count.get(i) ?? 0) + 1;
      if (n > item.sets_max) continue;
      count.set(i, n);
      k++;
      mid.push({ item, itemIndex: i, setNo: n, restAfter: 0, superset: null, target: item.next_target, minute: m });
    }
  } else if (format === 'amrap') {
    for (let r = 1; r <= 50; r++)
      for (const { item, i } of main) if (r <= item.sets_max) mid.push({ item, itemIndex: i, setNo: r, restAfter: 0, superset: null, target: item.next_target, round: r });
  } else {
    // pyramid: every exercise climbs its ladder step by step, in turn, with the rest after each step
    const ladders = main.map((x) => pyramidLadder(x.item));
    const steps = Math.max(...ladders.map((l) => l.length));
    for (let s = 0; s < steps; s++) {
      const inStep = main.map((x, k) => ({ ...x, ladder: ladders[k] })).filter((x) => s < x.ladder.length);
      inStep.forEach(({ item, i, ladder }, idx) => {
        const last = idx === inStep.length - 1;
        mid.push({ item, itemIndex: i, setNo: s + 1, restAfter: last ? item.rest_seconds : (item.inner_rest_seconds ?? 0), superset: null, target: ladder[s] });
      });
    }
  }
  return [...setSlots(all.filter((x) => x.item.phase === 'warmup')), ...mid, ...setSlots(all.filter((x) => x.item.phase === 'cooldown'))];
}

export const formatLabel = (f: RoutineFormat, minutes: number) =>
  f === 'emom' ? `EMOM ${minutes} min` : f === 'amrap' ? `AMRAP ${minutes} min` : f === 'pyramid' ? t('Pyramide', 'Pyramid') : null;

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

const LOADS: { resistance: PlanItem['resistance']; kg: number | null; label: () => string }[] = [
  { resistance: 'none', kg: null, label: () => t('Normal', 'Normal') },
  { resistance: 'weight', kg: 5, label: () => t('Lesté', 'Weighted') },
  { resistance: 'band', kg: null, label: () => t('Élastique', 'Band') },
  { resistance: 'counterweight', kg: 10, label: () => t('Assisté (kg)', 'Assisted (kg)') },
];
const BANDS = () => [t('léger', 'light'), t('moyen', 'medium'), t('fort', 'heavy')];
const STYLES: { key: string; style: PlanItem['style']; eccentric: boolean; label: () => string }[] = [
  { key: 'normal', style: 'normal', eccentric: false, label: () => t('Rythme normal', 'Normal tempo') },
  { key: 'explosive', style: 'explosive', eccentric: false, label: () => t('Explosif', 'Explosive') },
  { key: 'pause', style: 'pause', eccentric: false, label: () => t('Pause en bas', 'Paused') },
  { key: 'slow', style: 'normal', eccentric: true, label: () => t('Descente lente', 'Slow lowering') },
];
const modLabel = (it: PlanItem) =>
  [LOADS.find((l) => l.resistance === it.resistance)?.label(), it.style !== 'normal' || it.eccentric ? STYLES.find((st) => st.style === it.style && st.eccentric === !!it.eccentric)?.label() : null]
    .filter(Boolean)
    .join(', ');

function loadLabel(it: PlanItem) {
  if (it.resistance === 'weight' && it.load_kg) return `+${it.load_kg} kg`;
  if (it.resistance === 'counterweight' && it.load_kg) return t(`aide ${it.load_kg} kg`, `assist ${it.load_kg} kg`);
  if (it.resistance === 'band') return [t('élastique', 'band'), it.band].filter(Boolean).join(' ');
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

// Two plain choices (no cancel): resolves true for `yes`.
function choose(title: string, body: string, yes: string, no: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${body}\n\nOK = ${yes}`));
  return new Promise((resolve) =>
    Alert.alert(title, body, [
      { text: no, onPress: () => resolve(false) },
      { text: yes, onPress: () => resolve(true) },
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
  const { data: bodyweight } = useLoad((d) => lastValue(d, 'bodyweight'));
  // value and hold timer belong to one set: keyed so they reset when the set changes
  const [edit, setEdit] = useState<{ key: string; value: number } | null>(null);
  const [rest, setRest] = useState<{ until: number; total: number } | null>(null);
  // id of the scheduled "rest over" notification (see startRest)
  const restNote = useRef<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [holdState, setHoldState] = useState<{ key: string; start: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const audio = (profile?.audio_autoplay ?? 1) === 1;
  const say = useCallback((msg: string) => audio && speak(msg), [audio]);

  const format = data?.format ?? 'sets';
  const minutes = data?.minutes ?? 10;
  const clock = data?.edits.clock ?? null;
  const timed = format === 'emom' || format === 'amrap';
  const clockEnd = clock ? clock + minutes * 60000 : null;
  const timeUp = format === 'amrap' && clockEnd != null && now >= clockEnd;
  const logged = useMemo(() => new Set((data?.sets ?? []).map((s) => `${s.exercise_id}#${s.set_no}`)), [data?.sets]);
  const keyOf = (s: Slot) => `${s.item.exercise_id}#${s.setNo}`;
  const allSlots: Slot[] = useMemo(() => buildSlots(data?.plan ?? [], data?.format ?? 'sets'), [data?.plan, data?.format]);
  // AMRAP: once the time is up, the rounds not started are dropped
  const slots = timeUp ? allSlots.filter((s) => !isMainPhase(s.item.phase) || logged.has(keyOf(s))) : allSlots;
  const current = slots.find((s) => !logged.has(keyOf(s)));
  const doneCount = slots.filter((s) => logged.has(keyOf(s))).length;
  // a timed format waits for the clock before its first set
  const needsClock = timed && !clock && !!current && isMainPhase(current.item.phase);
  const clockRunning = timed && !!clockEnd && now < clockEnd + 60000 && !!current && isMainPhase(current.item.phase);
  const rounds = format === 'amrap' ? Math.max(0, ...(data?.sets ?? []).map((s) => s.set_no)) : 0;

  const currentKey = current ? keyOf(current) : 'done';
  const value = edit?.key === currentKey ? edit.value : (current?.target ?? 0);
  const setValue = (v: number) => setEdit({ key: currentKey, value: v });
  const hold = holdState?.key === currentKey ? holdState : null;
  const [showMods, setShowMods] = useState(false);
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
          `${current.item.exercise_name}. Série ${current.setNo}. Objectif ${current.target} ${current.item.unit === 'seconds' ? 'secondes' : 'répétitions'}.`,
          `${current.item.exercise_name}. Set ${current.setNo}. Target ${current.target} ${current.item.unit === 'seconds' ? 'seconds' : 'reps'}.`,
        ),
      );
    }
  }, [currentKey, current, rest, say]);

  // one ticking clock for rest, timed holds and the EMOM / AMRAP clock; the rest ends from the tick itself
  const nextName = current?.item.exercise_name;
  const holdTarget = current?.target ?? 0;
  useEffect(() => {
    if (!rest && !hold && !clockRunning) return;
    let countdownSaid = false;
    let goSaid = false;
    let targetSaid = false;
    let endSaid = false;
    let lastBeep = 0;
    const timer = setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (hold) {
        // 3-second countdown before a hold, then a cue when the target is reached
        const s = Math.floor((n - hold.start) / 1000);
        if (s >= 0 && !goSaid) {
          goSaid = true;
          if (Platform.OS !== 'web') Vibration.vibrate(200);
          say('Go');
        }
        if (s > 0 && s % 10 === 0 && s < holdTarget && s !== lastBeep) {
          lastBeep = s;
          cue('beep');
        }
        if (s >= holdTarget && holdTarget > 0 && !targetSaid) {
          targetSaid = true;
          cue('gong');
          if (Platform.OS !== 'web') Vibration.vibrate([0, 200, 100, 200]);
          say(t('Objectif atteint', 'Target reached'));
        }
      }
      if (format === 'amrap' && clockEnd && n >= clockEnd && !endSaid) {
        endSaid = true;
        if (Platform.OS !== 'web') Vibration.vibrate([0, 600, 200, 600]);
        say(t('Temps écoulé', 'Time is up'));
      }
      if (!rest) return;
      const left = Math.ceil((rest.until - n) / 1000);
      if (left <= 3 && left > 0 && !countdownSaid) {
        countdownSaid = true;
        say(t('Trois, deux, un', 'Three, two, one'));
      }
      if (left <= 0) {
        setRest(null);
        restNote.current = null;
        cue('gong');
        if (Platform.OS !== 'web') Vibration.vibrate([0, 400, 200, 400]);
        if (nextName) say(t(`C’est reparti. ${nextName}.`, `Let’s go. ${nextName}.`));
      }
    }, 250);
    return () => clearInterval(timer);
  }, [rest, hold, clockRunning, clockEnd, format, holdTarget, nextName, say]);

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

  // negative while the 3-second countdown runs
  const holdSecs = hold ? Math.floor((now - hold.start) / 1000) : 0;
  // the timer stops on its own at the target, so the set is neither cut short nor padded by the tap on Stop
  const holdDone = !!hold && holdTarget > 0 && holdSecs >= holdTarget;
  useEffect(() => {
    if (holdDone) validateSet(holdTarget);
  }, [holdDone]); // eslint-disable-line react-hooks/exhaustive-deps -- fires once when the target is reached

  function startHold() {
    setHold({ start: Date.now() + 3000 });
    say(t('Trois, deux, un', 'Three, two, one'));
  }

  // `held`: the hold stopped by itself at the target, logged at exactly the target
  async function validateSet(held?: number) {
    if (!current) return;
    if (held == null && hold && holdSecs < 0) return setHold(null); // stopped during the countdown: nothing to log
    const v = held ?? (hold ? holdSecs : value);
    setHold(null);
    await logSet(db, id, current.item, current.setNo, v, rpe, loaded ? kg : undefined, current.target);
    const nextSlot = slots[slots.indexOf(current) + 1];
    await reload();
    if (!nextSlot) return;
    // EMOM: rest until the next minute starts
    const restSecs = current.minute && clock ? Math.ceil((clock + current.minute * 60000 - Date.now()) / 1000) : current.restAfter;
    if (restSecs > 0) {
      startRest(Date.now() + restSecs * 1000, restSecs, nextSlot.item.exercise_name);
      say(t(`Repos, ${restSecs} secondes.`, `Rest, ${restSecs} seconds.`));
    }
  }

  // how the current exercise is done today: load (weighted, band, assisted) and style
  async function changeMod(patch: Partial<ItemMod>) {
    if (!current) return;
    const { resistance, load_kg, style, eccentric, band } = current.item;
    await modInWorkout(db, id, current.item.id, { resistance, load_kg, style, eccentric, band, ...patch });
    setLoadState(null);
    reload();
  }

  async function skipExercise() {
    if (!current) return;
    if (!(await confirm(t('Sauter cet exercice ?', 'Skip this exercise?'), t(`Les séries restantes de ${current.item.exercise_name} sont retirées pour aujourd’hui.`, `The remaining sets of ${current.item.exercise_name} are removed for today.`), t('Sauter', 'Skip')))) return;
    stopRest();
    await skipInWorkout(db, id, current.item.id);
    reload();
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
    // changes made during the session: for today only, or kept in the routine
    if (data?.session.routine_id && hasEdits(data.edits)) {
      const keep = await choose(
        t('Garder ces changements ?', 'Keep these changes?'),
        t('Tu as remplacé, ajouté, allongé ou changé la façon de faire des exercices. Les garder dans la routine pour les prochaines séances ?', 'You replaced, added, extended or changed how you did exercises. Keep them in the routine for the next sessions?'),
        t('Garder', 'Keep'),
        t('Juste aujourd’hui', 'Just today'),
      );
      if (keep) await keepEditsInRoutine(db, id);
    }
    // a free session can be kept to do again; it is renamed in the routine editor
    if (data && !data.session.routine_id && data.edits.added.length) {
      const keep = await choose(
        t('Garder cette séance comme routine ?', 'Keep this session as a routine?'),
        t('Tu pourras la refaire, la renommer et la placer dans un programme.', 'You can do it again, rename it and add it to a program.'),
        t('Garder', 'Keep'),
        t('Non merci', 'No thanks'),
      );
      if (keep) await saveSessionAsRoutine(db, id, t(`Séance du ${formatDay(localDate())}`, `Session of ${formatDay(localDate())}`));
    }
    setBusy(true);
    try {
      stopRest();
      await finishWorkout(db, id);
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
      {format === 'amrap' ? null : (
        <ProgressBar value={slots.length ? doneCount / slots.length : 0} label={t(`${doneCount} séries sur ${slots.length}`, `${doneCount} of ${slots.length} sets`)} />
      )}
      {formatLabel(format, minutes) ? (
        <Card tone="accent">
          <Row style={{ justifyContent: 'space-between' }}>
            <Row>
              <Timer color={colors.accent} size={20} />
              <Text weight="700">{formatLabel(format, minutes)}</Text>
            </Row>
            {clockEnd && timed ? (
              <Text variant="xl" live>
                {mmss(Math.max(0, Math.ceil((clockEnd - now) / 1000)))}
              </Text>
            ) : null}
          </Row>
          <Text variant="sm" color="textMuted">
            {format === 'emom'
              ? t('Une série au début de chaque minute : le reste de la minute sert de repos.', 'One set at the top of every minute: the rest of the minute is your rest.')
              : format === 'amrap'
                ? t(`Enchaîne les exercices sans repos, le plus de tours possible. Tours faits : ${rounds}.`, `Chain the exercises with no rest, as many rounds as possible. Rounds done: ${rounds}.`)
                : t('1, 2, 3… jusqu’à l’objectif puis on redescend, les exercices chacun leur tour.', '1, 2, 3… up to the target then back down, the exercises in turn.')}
          </Text>
        </Card>
      ) : null}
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

      {needsClock && !rest ? (
        <Card style={{ alignItems: 'center', gap: space[3], paddingVertical: space[5] }}>
          <Text variant="xl">{formatLabel(format, minutes)}</Text>
          <Text color="textMuted" style={{ textAlign: 'center' }}>
            {t('Prépare-toi, le chrono part dès que tu appuies.', 'Get ready, the clock starts as soon as you press.')}
          </Text>
          <Button
            label={t('Démarrer le chrono', 'Start the clock')}
            size="lg"
            icon={<Play color={colors.onAccent} size={20} />}
            onPress={async () => {
              await startClock(db, id);
              setNow(Date.now());
              say(t('C’est parti', 'Go'));
              reload();
            }}
            style={{ alignSelf: 'stretch' }}
          />
        </Card>
      ) : rest ? (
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
                {t('Exercice', 'Exercise')} {current.itemIndex + 1}/{data.plan.length} ·{' '}
                {current.minute
                  ? `${t('Minute', 'Minute')} ${current.minute}`
                  : current.round
                    ? `${t('Tour', 'Round')} ${current.round}`
                    : `${t('Série', 'Set')} ${current.setNo}/${slots.filter((s) => s.itemIndex === current.itemIndex).length}`}
              </Text>
              <Text variant="xl">{current.item.exercise_name}</Text>
            </View>
            <IconButton label={t('Voir l’exercice', 'See the exercise')} icon={<Info color={colors.accent} size={22} />} onPress={() => router.push(`/exercise/${current.item.exercise_id}`)} />
          </Row>
          <Row wrap gap={1}>
            <Button size="sm" variant="secondary"
              label={t('Remplacer', 'Replace')}
              icon={<Repeat color={colors.text} size={14} />}
              onPress={() => router.push(`/routine/pick?session=${id}&replace=${current.item.id}&exercise=${current.item.exercise_id}&phase=${current.item.phase}`)}
            />
            {format === 'sets' || !isMainPhase(current.item.phase) ? (
              <Button size="sm" variant="secondary"
                label={t('+1 série', '+1 set')}
                icon={<Plus color={colors.text} size={14} />}
                onPress={async () => {
                  await addSetInWorkout(db, id, current.item.id);
                  reload();
                }}
              />
            ) : null}
            <Button size="sm" variant="secondary" label={t('Sauter l’exercice', 'Skip exercise')} icon={<X color={colors.text} size={14} />} onPress={skipExercise} />
            <Button size="sm" variant={showMods ? 'primary' : 'secondary'} label={`${t('Mode', 'Mode')} : ${modLabel(current.item)}`} onPress={() => setShowMods(!showMods)} />
          </Row>
          {showMods ? (
            <View style={{ gap: space[1] }}>
              <Text variant="xs" color="textMuted">
                {t('Pour cet exercice aujourd’hui ; tu pourras le garder dans la routine à la fin.', 'For this exercise today; you can keep it in the routine at the end.')}
              </Text>
              <Row wrap gap={1}>
                {LOADS.map((l) => (
                  <Chip
                    key={l.resistance}
                    label={l.label()}
                    selected={current.item.resistance === l.resistance}
                    onPress={() => changeMod({ resistance: l.resistance, load_kg: l.kg ? (current.item.load_kg || l.kg) : null })}
                  />
                ))}
              </Row>
              {current.item.unit === 'reps' ? (
                <Row wrap gap={1}>
                  {STYLES.map((st) => (
                    <Chip
                      key={st.key}
                      label={st.label()}
                      selected={st.style === current.item.style && st.eccentric === !!current.item.eccentric}
                      onPress={() => changeMod({ style: st.style, eccentric: st.eccentric ? 1 : 0 })}
                    />
                  ))}
                </Row>
              ) : null}
            </View>
          ) : null}
          {/* always in view with a band: it is saved with every set. The program's own band comes first */}
          {current.item.resistance === 'band' ? (
            <Row wrap gap={1}>
              {[...new Set([data.bands[current.item.id], current.item.band, ...BANDS()])].map((b) =>
                b ? <Chip key={b} label={`${t('Élastique', 'Band')} ${b}`} selected={current.item.band === b} onPress={() => changeMod({ band: b })} /> : null,
              )}
            </Row>
          ) : null}
          <Text color="textMuted">
            {t('Objectif', 'Target')} : {current.target} {unitLabel(current.item.unit)} ·{' '}
            {data?.format === 'pyramid' && isMainPhase(current.item.phase) && current.item.unit === 'reps'
              ? t(`sommet de la pyramide ${current.item.next_target}`, `pyramid top ${current.item.next_target}`)
              : `${t('fourchette', 'range')} ${current.item.target_min}–${current.item.target_max}`}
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
              hint={
                bodyweight
                  ? t(
                      `Total soulevé : ${Math.round((bodyweight + (current.item.resistance === 'weight' ? kg : -kg)) * 10) / 10} kg avec ton poids (${bodyweight} kg)`,
                      `Total lifted: ${Math.round((bodyweight + (current.item.resistance === 'weight' ? kg : -kg)) * 10) / 10} kg with your weight (${bodyweight} kg)`,
                    )
                  : undefined
              }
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
                  {/* time left, the ring filling up as the hold goes on */}
                  <Ring
                    value={holdSecs < 0 ? 0 : holdSecs / Math.max(1, current.target)}
                    size={180}
                    stroke={10}
                    label={holdSecs < 0 ? t(`Départ dans ${-holdSecs}`, `Starting in ${-holdSecs}`) : t(`${Math.max(0, current.target - holdSecs)} secondes restantes`, `${Math.max(0, current.target - holdSecs)} seconds left`)}>
                    <Text variant="timer" color={holdSecs < 0 ? 'warning' : 'text'} live>
                      {holdSecs < 0 ? -holdSecs : Math.max(0, current.target - holdSecs)}
                    </Text>
                  </Ring>
                  <Text variant="sm" color="textMuted">
                    {holdSecs < 0 ? t('Prépare-toi…', 'Get ready…') : t(`secondes restantes · ${holdSecs} s tenues sur ${current.target}`, `seconds left · ${holdSecs} s held of ${current.target}`)}
                  </Text>
                  <Button label={holdSecs < 0 ? t('Annuler', 'Cancel') : 'Stop'} size="lg" onPress={() => validateSet()} icon={<Pause color={colors.onAccent} size={20} />} style={{ alignSelf: 'stretch' }} />
                </>
              ) : (
                <>
                  <Stepper label={t('Durée', 'Duration')} value={value} onChange={setValue} step={1} unit={t('secondes', 'seconds')} />
                  <Row>
                    <Button label={t('Chrono', 'Timer')} variant="secondary" onPress={startHold} icon={<Play color={colors.text} size={18} />} style={{ flex: 1 }} />
                    <Button label={t('Valider', 'Log')} onPress={() => validateSet()} icon={<Check color={colors.onAccent} size={18} />} style={{ flex: 1 }} />
                  </Row>
                </>
              )}
            </View>
          ) : (
            <>
              <Stepper label={t('Répétitions', 'Reps')} value={value} onChange={setValue} unit={t('répétitions', 'reps')} />
              <Button label={t('Valider la série', 'Log the set')} size="lg" onPress={() => validateSet()} icon={<Check color={colors.onAccent} size={20} />} />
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
      ) : !data.plan.length ? (
        <Card tone="accent" style={{ alignItems: 'center' }}>
          <Text variant="xl">{t('Séance libre', 'Free session')}</Text>
          <Text color="textMuted">{t('Ajoute un exercice pour commencer, puis les suivants au fur et à mesure.', 'Add an exercise to start, then the next ones as you go.')}</Text>
        </Card>
      ) : (
        <Card tone="accent" style={{ alignItems: 'center' }}>
          <Text variant="xl">{t('Toutes les séries sont faites', 'All sets are done')}</Text>
          <Text color="textMuted">{t('Termine pour enregistrer ta progression.', 'Finish to save your progress.')}</Text>
        </Card>
      )}

      <Button label={t('Terminer la séance', 'Finish the workout')} variant={current || !data.plan.length ? 'secondary' : 'primary'} size="lg" onPress={finish} loading={busy} />
      <Button
        label={t('Ajouter un exercice', 'Add an exercise')}
        variant={!data.plan.length ? 'primary' : current ? 'ghost' : 'secondary'}
        icon={<Plus color={colors.accent} size={18} />}
        onPress={() => router.push(`/routine/pick?session=${id}&phase=${current?.item.phase ?? 'strength'}`)}
      />

      <View style={{ gap: space[2] }}>
        {data.plan.map((it, i) => {
          const n = data.sets.filter((s) => s.exercise_id === it.exercise_id).length;
          const planned = slots.filter((s) => s.itemIndex === i).length;
          const amrapMain = format === 'amrap' && isMainPhase(it.phase);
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
              <Text variant="sm" color={!amrapMain && n >= planned ? 'success' : 'textMuted'}>
                {amrapMain ? n : `${n}/${planned}`} × {format === 'pyramid' && isMainPhase(it.phase) && it.unit === 'reps' ? `1→${it.next_target}→1` : format === 'sets' || !isMainPhase(it.phase) ? targetsLabel(it, planned) : it.next_target} {unitLabel(it.unit)}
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
