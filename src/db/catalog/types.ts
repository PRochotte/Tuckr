export type Cat = 'strength' | 'flexibility' | 'balance' | 'cardio' | 'skill' | 'other';

export type Ex = {
  slug: string;
  name: string;
  cat: Cat;
  disc: string;
  diff: number;
  unit?: 'reps' | 'seconds';
  q: [number, number, number, number]; // strength, flexibility, cardio, balance
  mu: string[];
  eq?: string[]; // all required; '|' inside one entry = alternatives
  desc: string;
  cues: string[];
  uni?: boolean;
};

export type Objective = { slug: string; name: string; kind: 'skill' | 'discipline' | 'quality'; ladder: string[] };

// A tier criterion: `sets` sets of at least `target` (reps or seconds) on `ex`, in `sessions` different sessions,
// with at least `load` kg added when given (weighted tiers).
export type Crit = { ex: string; sets: number; target: number; sessions: number; load?: number };
export type TierSeed = { tier: number; name: string; key: string[]; crit: Crit[]; advice: string };
export type TrackSeed = { slug: string; name: string; skill?: boolean; tiers: TierSeed[] };
