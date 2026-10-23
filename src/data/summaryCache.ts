import type { Summary } from './workouts';

// The summary screen shows what finishWorkout computed; it is not stored, only the session totals are.
const cache = new Map<string, Summary>();
export const rememberSummary = (id: string, s: Summary) => cache.set(id, s);
export const recallSummary = (id: string) => cache.get(id) ?? null;
