import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Category, Lang } from '../types';

export type AnswerStyle = 'choices' | 'typing';

interface SettingsState {
  lang: Lang;
  region: string;
  categories: Category[];
  /** Number of questions per round. 0 means all. */
  count: number;
  answerStyle: AnswerStyle;
  timedSeconds: number;
  /** Show a place's name while hovering it on the map (Explore and Results). */
  hoverNames: boolean;
  /** Item keys the player unticked in the place picker. */
  excluded: string[];
  set:(patch: Partial<Omit<SettingsState, 'set' | 'toggleCategory'>>) => void;
  toggleCategory: (c: Category) => void;
}

const browserLang: Lang =
  typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('pl') ? 'pl' : 'en';

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      lang: browserLang,
      region: 'africa',
      categories: ['countries'],
      count: 10,
      answerStyle: 'choices',
      timedSeconds: 60,
      hoverNames: true,
      excluded: [],
      set:(patch) => set(patch),
      toggleCategory: (c) =>
        set((s) => ({
          categories: s.categories.includes(c) ? s.categories.filter((x) => x !== c) : [...s.categories, c],
        })),
    }),
    { name: 'atlas-trainer:settings', version: 1 },
  ),
);
