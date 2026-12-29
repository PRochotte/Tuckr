// Generated file.
export const SCHEMA_LATEST = `
-- Local schema for the calisthenics app (SQLite on the phone, via expo-sqlite + Drizzle).
-- No server, no accounts, no free-tier caps, no billing. One user per device.
-- Ids are UUID strings generated in the app, so an export can be re-imported or merged without id clashes.
-- Times are ISO-8601 strings in UTC (e.g. 2026-10-23T18:05:00Z); calendar days are 'YYYY-MM-DD' in the user's timezone.
-- Booleans are 0/1. Lists are JSON text.

-- ===== app settings and profile (single row) =====
create table profile (
  id integer primary key check (id = 1),
  display_name text,
  birth_year integer,
  sex text check (sex in ('male','female','other')),
  body_weight_kg real,
  height_cm real,
  experience text not null default 'beginner' check (experience in ('beginner','intermediate','advanced')),
  xp integer not null default 0 check (xp >= 0),
  level integer not null default 1 check (level >= 1),
  timezone text not null default 'UTC',
  locale text not null default 'fr',
  units text not null default 'metric' check (units in ('metric','imperial')),
  theme text not null default 'system',
  audio_autoplay integer not null default 1,
  onboarding_done integer not null default 0,
  created_at text not null,
  updated_at text not null
);

create table settings (            -- anything else, key/value
  key text primary key,
  value text not null
);

-- ===== catalog (bundled generic content + user custom rows) =====
create table muscles (
  id text primary key,
  slug text not null unique,
  name text not null,
  body_region text not null check (body_region in ('upper','core','lower'))
);

create table joints (
  id text primary key,
  slug text not null unique,
  name text not null
);

create table equipment (
  id text primary key,
  slug text not null unique,
  name text not null,
  is_custom integer not null default 0
);

create table exercises (
  id text primary key,
  slug text not null unique,
  name text not null,
  description text,
  cues text,                         -- JSON array of short coaching cues
  media_uri text,                    -- bundled asset or local file; null = illustration only
  category text not null check (category in ('strength','flexibility','balance','cardio','skill','other')),
  discipline text,                   -- calisthenics, weights, yoga, gymnastics, mobility...
  difficulty integer not null check (difficulty between 1 and 10),
  default_unit text not null default 'reps' check (default_unit in ('reps','seconds')),
  unilateral integer not null default 0,
  score_strength integer not null default 0 check (score_strength between 0 and 10),
  score_flexibility integer not null default 0 check (score_flexibility between 0 and 10),
  score_cardio integer not null default 0 check (score_cardio between 0 and 10),
  score_balance integer not null default 0 check (score_balance between 0 and 10),
  is_custom integer not null default 0,
  is_archived integer not null default 0,
  created_at text not null,
  updated_at text not null
);
create index ix_exercises_category on exercises (category, difficulty);
create index ix_exercises_custom on exercises (is_custom);

create table exercise_muscles (
  exercise_id text not null references exercises(id) on delete cascade,
  muscle_id text not null references muscles(id) on delete cascade,
  is_primary integer not null default 1,
  primary key (exercise_id, muscle_id)
);
create index ix_exercise_muscles_muscle on exercise_muscles (muscle_id);

create table exercise_joints (
  exercise_id text not null references exercises(id) on delete cascade,
  joint_id text not null references joints(id) on delete cascade,
  primary key (exercise_id, joint_id)
);
create index ix_exercise_joints_joint on exercise_joints (joint_id);

-- equipment_group lets "bar OR rings" be expressed: rows with the same group are alternatives
create table exercise_equipment (
  exercise_id text not null references exercises(id) on delete cascade,
  equipment_id text not null references equipment(id) on delete cascade,
  equipment_group integer not null default 0,
  primary key (exercise_id, equipment_id)
);
create index ix_exercise_equipment_equipment on exercise_equipment (equipment_id);

-- skill tree edge: easier -> harder
create table exercise_progressions (
  easier_id text not null references exercises(id) on delete cascade,
  harder_id text not null references exercises(id) on delete cascade,
  primary key (easier_id, harder_id),
  check (easier_id <> harder_id)
);
create index ix_progressions_harder on exercise_progressions (harder_id);

-- objectives: skill families and goals (push-up, pull-up, handstand, yoga, weights, wushu...)
create table objectives (
  id text primary key,
  slug text not null unique,
  name text not null,
  kind text not null check (kind in ('skill','discipline','quality')),
  media_uri text,
  is_custom integer not null default 0
);

create table objective_exercises (    -- the ladder of an objective, in order
  objective_id text not null references objectives(id) on delete cascade,
  exercise_id text not null references exercises(id) on delete cascade,
  step integer not null,
  primary key (objective_id, exercise_id)
);
create index ix_objective_exercises_exercise on objective_exercises (exercise_id);

create table user_objectives (        -- what the user picked + mastery ring on the objectives screen
  objective_id text primary key references objectives(id) on delete cascade,
  is_active integer not null default 1,
  is_visible integer not null default 1,
  mastery_step integer not null default 0,
  updated_at text not null
);

-- ===== onboarding assessment =====
create table assessments (
  id text primary key,
  taken_at text not null,
  answers text not null default '{}'  -- JSON: exercise_id -> 'yes'|'no'|reps
);

-- ===== locations (equipment profiles) and band sets =====
create table locations (
  id text primary key,
  name text not null,
  kind text not null check (kind in ('home','gym','park','other')),
  is_default integer not null default 0,
  created_at text not null,
  updated_at text not null
);

create table location_equipment (
  location_id text not null references locations(id) on delete cascade,
  equipment_id text not null references equipment(id) on delete cascade,
  primary key (location_id, equipment_id)
);
create index ix_location_equipment_equipment on location_equipment (equipment_id);

create table band_sets (
  id text primary key,
  name text not null,
  bands text not null default '[]',   -- JSON: [{label, color, force_kg}]
  total_force_kg real not null default 0,
  created_at text not null
);

-- ===== routines (one workout) =====
create table routines (
  id text primary key,
  name text not null,
  description text,
  source text not null check (source in ('builtin','generated','custom','imported')),
  est_minutes integer check (est_minutes > 0),
  format text not null default 'sets' check (format in ('sets','emom','amrap','pyramid')),  -- v5: how the main work is run
  format_minutes integer check (format_minutes > 0),  -- EMOM / AMRAP length
  practice integer not null default 0,  -- v9: technique / mobility session that does not move the targets
  away_routine_id text references routines(id) on delete set null deferrable initially deferred,     -- v10: version done away from home; deferred so a backup restores in any order
  catchup_routine_id text references routines(id) on delete set null deferrable initially deferred,  -- v10: home version used when an earlier session of the week was done away
  location_id text references locations(id) on delete set null,
  is_archived integer not null default 0,
  created_at text not null,
  updated_at text not null
);
create index ix_routines_source on routines (source);

-- one row per exercise slot; supersets share superset_group; ranges drive progression
create table routine_items (
  id text primary key,
  routine_id text not null references routines(id) on delete cascade,
  position integer not null,
  exercise_id text not null references exercises(id) on delete restrict,
  superset_group integer,
  unit text not null default 'reps' check (unit in ('reps','seconds')),
  sets_min integer not null default 3 check (sets_min > 0),
  sets_max integer not null default 3,
  target_min integer not null check (target_min > 0),      -- reps or seconds
  target_max integer not null,
  rest_seconds integer not null default 90 check (rest_seconds >= 0),
  inner_rest_seconds integer,                               -- rest between exercises of a superset
  eccentric integer not null default 0,
  resistance text not null default 'none' check (resistance in ('none','weight','band','counterweight')),
  load_kg real,
  band_set_id text references band_sets(id) on delete set null,
  rpe_target real check (rpe_target between 1 and 10),
  notes text,
  style text not null default 'normal' check (style in ('normal','explosive','pause')),   -- v3
  phase text not null default 'strength' check (phase in ('warmup','skill','strength','cooldown')),   -- v4: part of the session
  band text,                         -- v10: which band, free label (light, purple...) when resistance = band
  check (sets_max >= sets_min),
  check (target_max >= target_min),
  unique (routine_id, position)
);
create index ix_routine_items_exercise on routine_items (exercise_id);
create index ix_routine_items_band on routine_items (band_set_id);

-- ===== journeys (programs): generated OR built by the user =====
create table journeys (
  id text primary key,
  name text not null,
  description text,
  source text not null check (source in ('builtin','generated','custom','imported')),
  status text not null default 'draft' check (status in ('draft','active','paused','done','archived')),
  objective_id text references objectives(id) on delete set null,
  location_id text references locations(id) on delete set null,
  schedule_kind text not null default 'weekdays' check (schedule_kind in ('weekdays','every_n_days','cycle')),
  weekdays text,                     -- JSON [1..7] when schedule_kind = weekdays (1 = Monday)
  every_n_days integer check (every_n_days > 0),
  cycle_length_days integer check (cycle_length_days > 0),
  duration_weeks integer check (duration_weeks > 0),         -- null = open-ended
  session_minutes integer check (session_minutes > 0),
  deload_every_weeks integer check (deload_every_weeks > 0),
  progression_mode text not null default 'auto' check (progression_mode in ('auto','manual')),
  start_date text,
  color text,                        -- accent name from the theme (v2)
  created_at text not null,
  updated_at text not null
);
create index ix_journeys_status on journeys (status);

-- the program template: which routine on which slot (weekday or cycle day), optionally per week/phase
create table journey_slots (
  id text primary key,
  journey_id text not null references journeys(id) on delete cascade,
  week_from integer not null default 1,
  week_to integer,                   -- null = until the end
  day_key integer not null,          -- weekday 1..7, or cycle day 1..n
  routine_id text not null references routines(id) on delete restrict,
  position integer not null default 0,
  unique (journey_id, week_from, day_key, position)
);
create index ix_journey_slots_routine on journey_slots (routine_id);

-- materialised calendar: generated from slots when a journey is started or edited
create table planned_sessions (
  id text primary key,
  journey_id text not null references journeys(id) on delete cascade,
  routine_id text not null references routines(id) on delete restrict,
  scheduled_on text not null,        -- local date
  status text not null default 'planned' check (status in ('planned','done','skipped','moved')),
  unique (journey_id, scheduled_on, routine_id)
);
create index ix_planned_sessions_date on planned_sessions (scheduled_on);
create index ix_planned_sessions_routine on planned_sessions (routine_id);

-- ===== workout logs =====
create table workout_sessions (
  id text primary key,
  planned_session_id text references planned_sessions(id) on delete set null,
  routine_id text references routines(id) on delete set null,
  routine_name text not null,        -- copied so history survives routine edits/deletes
  location_id text references locations(id) on delete set null,
  started_at text not null,
  ended_at text,
  status text not null default 'in_progress' check (status in ('in_progress','finished','abandoned')),
  xp_earned integer not null default 0,
  notes text,
  pain text,                         -- v5: comma list of sore areas noted after the session
  plan_edits text,                   -- v5: JSON of changes made during the session (added, replaced, skipped, extra sets)
  place text check (place in ('home','away')),               -- v10: null = not asked
  fatigue integer check (fatigue between 1 and 10),          -- v10: asked at the end of the session
  summary text                       -- v7: JSON of what finishing it computed (records, targets moved, unlocks)
);
create index ix_workout_sessions_started on workout_sessions (started_at);
create index ix_workout_sessions_planned on workout_sessions (planned_session_id);
create index ix_workout_sessions_routine on workout_sessions (routine_id);

create table set_logs (
  id text primary key,
  workout_session_id text not null references workout_sessions(id) on delete cascade,
  routine_item_id text references routine_items(id) on delete set null,
  exercise_id text not null references exercises(id) on delete restrict,
  set_no integer not null check (set_no > 0),
  unit text not null check (unit in ('reps','seconds')),
  target integer,
  value integer not null,            -- reps done or seconds held
  load_kg real,
  band_set_id text references band_sets(id) on delete set null,
  eccentric integer not null default 0,
  band text,                         -- v10: band used for this set, null = none
  rpe real check (rpe between 1 and 10),
  logged_at text not null,
  unique (workout_session_id, exercise_id, set_no)
);
create index ix_set_logs_exercise on set_logs (exercise_id, logged_at);
create index ix_set_logs_item on set_logs (routine_item_id);
create index ix_set_logs_band on set_logs (band_set_id);

-- ===== progression, mastery, records =====
create table exercise_progress (
  exercise_id text primary key references exercises(id) on delete cascade,
  mastery integer not null default 0 check (mastery between 0 and 5),
  is_mastered integer not null default 0,
  next_sets integer,
  next_target integer,
  next_load real,                    -- v3: load for the next session (weighted / assisted items)
  stall_sessions integer not null default 0,   -- v4: sessions in a row with no progress
  next_bumped integer not null default 0,      -- v8: first sets asked one step above next_target (9/9/9 -> 10/9/9 -> 10/10/9)
  streak_success integer not null default 0,
  streak_fail integer not null default 0,
  last_done_at text,
  updated_at text not null
);

create table personal_records (
  id text primary key,
  exercise_id text not null references exercises(id) on delete cascade,
  metric text not null check (metric in ('reps','seconds','load_kg','volume')),
  value real not null,
  achieved_at text not null,
  set_log_id text references set_logs(id) on delete set null
);
create index ix_pr_exercise on personal_records (exercise_id, metric, value);
create index ix_pr_set on personal_records (set_log_id);

create table xp_events (
  id text primary key,
  amount integer not null,
  reason text not null check (reason in ('session','pr','mastery','streak','objective')),
  ref_id text,
  created_at text not null
);
create index ix_xp_created on xp_events (created_at);

create table quality_snapshots (     -- strength / flexibility / cardio / balance levels over time
  day text not null,
  strength real not null,
  flexibility real not null,
  cardio real not null,
  balance real not null,
  primary key (day)
);

create table muscle_load (
  muscle_id text primary key references muscles(id) on delete cascade,
  load real not null default 0,
  updated_at text not null
);

-- ===== backups =====
create table backup_log (
  id text primary key,
  kind text not null check (kind in ('export_json','export_csv','import_json','auto_backup')),
  file_name text not null,
  schema_version integer not null,
  created_at text not null
);

-- ===== mini coach (rule-based) =====
create table coach_tracks (           -- push, pull, legs, core, handstand, mobility...
  id text primary key,
  slug text not null unique,
  name text not null,
  position integer not null default 0
);

create table coach_tiers (            -- paliers: bundled content
  id text primary key,
  track_id text not null references coach_tracks(id) on delete cascade,
  tier integer not null check (tier >= 1),
  name text not null,
  key_exercise_ids text not null default '[]',  -- JSON array of exercise ids
  criteria text not null,             -- JSON: [{exercise_id, sets, unit, target, sessions}]
  advice text,
  unique (track_id, tier)
);

create table user_tracks (
  track_id text primary key references coach_tracks(id) on delete cascade,
  current_tier integer not null default 1,
  progress real not null default 0 check (progress between 0 and 1),
  placed_by text not null default 'quiz' check (placed_by in ('quiz','test','manual','unlock')),
  last_checked_at text,
  auto_adjust_program integer not null default 0,
  updated_at text not null
);

create table tier_unlocks (
  id text primary key,
  track_id text not null references coach_tracks(id) on delete cascade,
  tier integer not null,
  unlocked_at text not null,
  workout_session_id text references workout_sessions(id) on delete set null
);
create index ix_tier_unlocks_track on tier_unlocks (track_id);
create index ix_tier_unlocks_session on tier_unlocks (workout_session_id);

create table coach_messages (
  id text primary key,
  kind text not null check (kind in ('tip','unlock','checkin','warning','congrats')),
  rule text not null,                 -- which rule produced it, for de-duplication
  title text not null,
  body text not null,
  action text,                        -- JSON: {label, route}
  status text not null default 'new' check (status in ('new','read','dismissed','snoozed')),
  created_at text not null,
  snooze_until text
);
create index ix_coach_messages_status on coach_messages (status, created_at);

-- ===== measurements (v5): monthly test results, body weight, waist =====
create table measurements (
  id text primary key,
  measured_on text not null,          -- local date
  kind text not null,                 -- bodyweight, waist, max_pullups, max_dips, max_pushups, lsit_hold, max_squats
  value real not null check (value >= 0),
  created_at text not null
);
create index ix_measurements on measurements (kind, measured_on);

-- ===== running (v4) =====
create table runs (
  id text primary key,
  run_on text not null,               -- local date
  kind text not null check (kind in ('easy','intervals','tempo','long','race')),
  distance_km real not null check (distance_km > 0),
  duration_s integer not null check (duration_s > 0),
  rpe real check (rpe between 1 and 10),
  notes text,
  elevation_m integer check (elevation_m >= 0),   -- v6: figures copied from Strava or a watch, all optional
  avg_hr integer check (avg_hr between 30 and 250),
  max_hr integer check (max_hr between 30 and 250),
  cadence integer check (cadence between 50 and 250), -- steps per minute
  calories integer check (calories >= 0),
  weather text,                       -- v6: comma list (sun, clouds, rain, wind, snow, fog)
  temp_c real check (temp_c between -40 and 60),
  created_at text not null
);
create index ix_runs_date on runs (run_on);

-- ===== progress videos (v4): files live in the app's document folder, not in backups =====
create table exercise_videos (
  id text primary key,
  exercise_id text not null references exercises(id) on delete cascade,
  file_name text not null,
  duration_ms integer,
  note text,
  recorded_at text not null
);
create index ix_exercise_videos on exercise_videos (exercise_id, recorded_at);
`;
