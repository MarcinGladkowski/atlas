import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { MAX_BOX, nextBox } from '../game/srs';

export interface ItemStat {
  /** Leitner box: 0 = new or just missed, MAX_BOX = well known */
  box: number;
  seen: number;
  correct: number;
  /** Epoch ms of the last answer */
  last: number;
}

interface ProgressState {
  stats: Record<string, ItemStat>;
  /** Best timed-challenge scores, keyed by region + categories + duration */
  best: Record<string, number>;
  record: (key: string, correct: boolean) => void;
  setBest: (key: string, score: number) => boolean;
  reset: () => void;
}

export const useProgress = create<ProgressState>()(
  persist(
    (set, get) => ({
      stats: {},
      best: {},
      record: (key, correct) =>
        set((s) => {
          const prev = s.stats[key] ?? { box: 0, seen: 0, correct: 0, last: 0 };
          return {
            stats: {
              ...s.stats,
              [key]: {
                box: nextBox(prev.box, correct),
                seen: prev.seen + 1,
                correct: prev.correct + (correct ? 1 : 0),
                last: Date.now(),
              },
            },
          };
        }),
      setBest: (key, score) => {
        if (score <= (get().best[key] ?? 0)) return false;
        set((s) => ({ best: { ...s.best, [key]: score } }));
        return true;
      },
      reset: () => set({ stats: {}, best: {} }),
    }),
    { name: 'atlas-trainer:progress', version: 1 },
  ),
);

export function isMastered(stat: ItemStat | undefined): boolean {
  return !!stat && stat.box >= MAX_BOX - 1;
}
