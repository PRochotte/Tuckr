export type Unit = 'reps' | 'seconds';

// Parts of a session, in the order they are done
export type Phase = 'warmup' | 'skill' | 'strength' | 'cooldown';
export const PHASES: Phase[] = ['warmup', 'skill', 'strength', 'cooldown'];

export type Profile = {
  id: 1;
  display_name: string | null;
  experience: 'beginner' | 'intermediate' | 'advanced';
  xp: number;
  level: number;
  timezone: string;
  audio_autoplay: number;
  onboarding_done: number;
};

export type Exercise = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  cues: string | null;
  category: 'strength' | 'flexibility' | 'balance' | 'cardio' | 'skill' | 'other';
  discipline: string | null;
  difficulty: number;
  default_unit: Unit;
  unilateral: number;
  score_strength: number;
  score_flexibility: number;
  score_cardio: number;
  score_balance: number;
  is_custom: number;
};

export type RoutineItem = {
  id: string;
  routine_id: string;
  position: number;
  exercise_id: string;
  superset_group: number | null;
  unit: Unit;
  sets_min: number;
  sets_max: number;
  target_min: number;
  target_max: number;
  rest_seconds: number;
  inner_rest_seconds: number | null;
  eccentric: number;
  resistance: 'none' | 'weight' | 'band' | 'counterweight';
  load_kg: number | null;
  rpe_target: number | null;
  notes: string | null;
  style: 'normal' | 'explosive' | 'pause';
  phase: Phase;
  band?: string | null; // v10: which band, when resistance = band
};

export type Place = 'home' | 'away';

export type Routine = {
  id: string;
  name: string;
  description: string | null;
  source: 'builtin' | 'generated' | 'custom' | 'imported';
  est_minutes: number | null;
  format: RoutineFormat;
  format_minutes: number | null;
  practice?: number; // v9: 1 = technique / mobility session, the targets do not move
  away_routine_id?: string | null; // v10: version done away from home
  catchup_routine_id?: string | null; // v10: home version used when an earlier session of the week was done away
  created_at?: string;
};

// sets: classic sets and rests. emom: one set at the top of every minute. amrap: as many rounds as
// possible in the time. pyramid: 1, 2, 3… up to the target and back down, exercises in turn.
export type RoutineFormat = 'sets' | 'emom' | 'amrap' | 'pyramid';

export type Journey = {
  id: string;
  name: string;
  description: string | null;
  source: 'builtin' | 'generated' | 'custom' | 'imported';
  status: 'draft' | 'active' | 'paused' | 'done' | 'archived';
  schedule_kind: 'weekdays' | 'every_n_days' | 'cycle';
  weekdays: string | null;
  every_n_days: number | null;
  cycle_length_days: number | null;
  duration_weeks: number | null;
  session_minutes: number | null;
  deload_every_weeks: number | null;
  progression_mode: 'auto' | 'manual';
  start_date: string | null;
  color: string | null;
};

export type PlannedSession = {
  id: string;
  journey_id: string;
  routine_id: string;
  scheduled_on: string;
  status: 'planned' | 'done' | 'skipped' | 'moved';
};

export type CoachMessage = {
  id: string;
  kind: 'tip' | 'unlock' | 'checkin' | 'warning' | 'congrats';
  rule: string;
  title: string;
  body: string;
  action: string | null;
  status: 'new' | 'read' | 'dismissed' | 'snoozed';
  created_at: string;
};

export type RunKind = 'easy' | 'intervals' | 'tempo' | 'long' | 'race';

export type Run = {
  id: string;
  run_on: string;
  kind: RunKind;
  distance_km: number;
  duration_s: number;
  rpe: number | null;
  notes: string | null;
  elevation_m: number | null;
  avg_hr: number | null;
  max_hr: number | null;
  cadence: number | null;
  calories: number | null;
  weather: string | null; // comma list of Weather
  temp_c: number | null;
  created_at: string;
};
export type Weather = 'sun' | 'clouds' | 'rain' | 'wind' | 'snow' | 'fog';
