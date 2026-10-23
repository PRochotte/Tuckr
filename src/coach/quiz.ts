import { t as tr } from '@/i18n';

// Level check: real numbers (max reps, holds, added weight) and skill levels, turned into a tier per track.
// A tier is the one the user is working towards, so placement lands on the first tier not yet achieved.

export type QuizAnswers = {
  pushups: number; // max strict push-ups in a row
  explosive: number; // 0 none, 1 explosive, 2 clap, 3 double clap, 4 superman
  pullups: number; // max strict pull-ups
  hang: number; // only when pullups = 0: 0 < 20 s hang, 1 can hang, 2 does negatives
  weightedPull: number; // kg added for 5 clean pull-ups (0 = never)
  muscleUps: number; // max strict muscle-ups
  dips: number;
  weightedDip: number; // kg added for 5 dips
  squats: number;
  pistols: number; // per leg
  plank: number; // seconds
  lsit: number; // seconds
  handstand: number; // 0 never, 1 feet on wall, 2 wall handstand 30 s, 3 free 10 s, 4 free 30 s+
  hspuWall: number; // wall handstand push-ups
  frontLever: number; // 0 never, 1 tuck, 2 adv tuck, 3 one leg, 4 straddle, 5 full
  planche: number; // 0 never, 1 lean, 2 tuck, 3 adv tuck, 4 straddle, 5 full
  backLever: number; // 0 never, 1 skin the cat, 2 tuck, 3 adv tuck, 4 straddle, 5 full
  flag: number; // 0 never, 1 vertical, 2 tuck, 3 straddle, 4 full
};

export const EMPTY_QUIZ: QuizAnswers = {
  pushups: 0,
  explosive: 0,
  pullups: 0,
  hang: 0,
  weightedPull: 0,
  muscleUps: 0,
  dips: 0,
  weightedDip: 0,
  squats: 0,
  pistols: 0,
  plank: 0,
  lsit: 0,
  handstand: 0,
  hspuWall: 0,
  frontLever: 0,
  planche: 0,
  backLever: 0,
  flag: 0,
};

// Answer labels for the level questions, in the current language (the index is what gets stored).
export const levels = () => {
  const never = tr('Jamais', 'Never');
  return {
    explosive: [tr('Non', 'No'), tr('Pompes explosives', 'Explosive push-ups'), tr('Pompes claquées', 'Clap push-ups'), 'Double clap', 'Superman'],
    hang: [tr('Je tiens moins de 20 s suspendu', 'I hang for less than 20 s'), tr('Je tiens suspendu', 'I can hang'), tr('Je fais des négatives', 'I do negatives')],
    handstand: [never, tr('Pieds au mur', 'Feet on the wall'), tr('Poirier au mur 30 s', 'Wall handstand 30 s'), tr('Libre 10 s', 'Freestanding 10 s'), tr('Libre 30 s et +', 'Freestanding 30 s+')],
    frontLever: [never, tr('Groupé', 'Tuck'), tr('Groupé avancé', 'Advanced tuck'), tr('Une jambe', 'One leg'), tr('Jambes écartées', 'Straddle'), tr('Complet', 'Full')],
    planche: [never, 'Lean', tr('Groupée', 'Tuck'), tr('Groupée avancée', 'Advanced tuck'), tr('Jambes écartées', 'Straddle'), tr('Complète', 'Full')],
    backLever: [never, 'Skin the cat', tr('Groupé', 'Tuck'), tr('Groupé avancé', 'Advanced tuck'), tr('Jambes écartées', 'Straddle'), tr('Complet', 'Full')],
    flag: [never, tr('Vertical', 'Vertical'), tr('Groupé', 'Tuck'), tr('Jambes écartées', 'Straddle'), tr('Complet', 'Full')],
  };
};

// tier = index of the first threshold the value does not reach (+1)
const step = (value: number, thresholds: number[]) => thresholds.filter((t) => value >= t).length + 1;

// Objectives that map to a skill track: choosing one makes the coach follow that track even from tier 1.
export const SKILL_OBJECTIVE_TRACK: Record<string, string> = {
  'front-lever': 'front-lever',
  planche: 'planche',
  'back-lever': 'back-lever',
  'muscle-up': 'muscle-up',
  'human-flag': 'flag',
  explosive: 'explosive',
};

export function placeFromQuiz(a: QuizAnswers, skillTracks: string[] = []): Record<string, number> {
  const tiers: Record<string, number> = {};

  // push: 0 → wall, 1-4 → knees, 5-14 → full push-ups, 15-29 → volume, 30+ → explosive, then explosive level
  let push = a.pushups === 0 ? 1 : step(a.pushups, [1, 5, 15, 30]) + 1; // 1-4 → 3, 5-14 → 4, 15-29 → 5, 30+ → 6
  if (a.pushups >= 50) push = Math.max(push, 7);
  if (a.explosive >= 2) push = Math.max(push, 7);
  if (a.explosive >= 3) push = Math.max(push, 8);
  if (a.explosive >= 4) push = Math.max(push, 9);
  tiers.push = push;

  // pull: no pull-up yet → hang / rows / band; then reps; then added weight for 5 reps
  let pull: number;
  if (a.pullups === 0) pull = [1, 2, 4][a.hang] ?? 1;
  else pull = step(a.pullups, [5, 10, 18]) + 4; // 1-4 → 5, 5-9 → 6, 10-17 → 7, 18+ → 8
  if (a.weightedPull > 0 && a.pullups >= 10) pull = Math.max(pull, 8);
  if (a.weightedPull >= 10) pull = Math.max(pull, 9);
  if (a.weightedPull >= 20) pull = Math.max(pull, 10);
  if (a.weightedPull >= 30) pull = Math.max(pull, 11);
  tiers.pull = pull;

  // dips
  let dips = a.dips === 0 ? 1 : step(a.dips, [5, 12, 20]) + 1; // 1-4 → 2, 5-11 → 3, 12-19 → 4, 20+ → 5
  if (a.weightedDip >= 10) dips = Math.max(dips, 6);
  if (a.weightedDip >= 20) dips = Math.max(dips, 7);
  if (a.weightedDip >= 35) dips = Math.max(dips, 9);
  tiers.dips = dips;

  // legs: squats until pistols, then pistol reps
  let legs = step(a.squats, [20, 40]); // <20 → 1, 20-39 → 2, 40+ → 3
  if (a.squats >= 40) legs = 4;
  if (a.pistols >= 1) legs = step(a.pistols, [5, 10]) + 5; // 1-4 → 6, 5-9 → 7, 10+ → 8
  tiers.legs = legs;

  // core: plank, then L-sit
  let core = step(a.plank, [30, 60]); // <30 → 1, 30-59 → 2, 60+ → 3
  if (a.lsit >= 1) core = Math.max(core, step(a.lsit, [15, 25]) + 5); // 1-14 → 6, 15-24 → 7, 25+ → 8
  tiers.core = core;

  // balance & handstand push-ups
  let balance = [1, 2, 3, 5, 6][a.handstand] ?? 1;
  if (a.hspuWall >= 6) balance = Math.max(balance, 7);
  tiers.balance = balance;

  // skill tracks: followed when the user already works on them, or picked the objective
  const follow = (slug: string, level: number) => level > 0 || skillTracks.includes(slug);
  if (follow('front-lever', a.frontLever)) tiers['front-lever'] = Math.min(6, a.frontLever + 1);
  if (follow('planche', a.planche)) tiers.planche = Math.min(6, a.planche + 1);
  if (follow('back-lever', a.backLever)) tiers['back-lever'] = [1, 3, 4, 5, 6, 6][a.backLever] ?? 1;
  if (follow('flag', a.flag)) tiers.flag = [1, 3, 4, 5, 5][a.flag] ?? 1;
  if (follow('muscle-up', a.muscleUps)) tiers['muscle-up'] = a.muscleUps === 0 ? (a.pullups >= 10 ? 2 : 1) : a.muscleUps < 5 ? 5 : 6;
  if (follow('explosive', a.explosive)) tiers.explosive = Math.min(4, a.explosive + 1);
  return tiers;
}

export function experienceFromTiers(tiers: Record<string, number>): 'beginner' | 'intermediate' | 'advanced' {
  const base = ['push', 'pull', 'dips', 'legs', 'core'].map((k) => tiers[k] ?? 1);
  const avg = base.reduce((a, b) => a + b, 0) / base.length;
  return avg >= 7 ? 'advanced' : avg >= 4 ? 'intermediate' : 'beginner';
}
