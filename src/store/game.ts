import { create } from 'zustand';
import type { Item, Mode } from '../types';

export interface Answer {
  item: Item;
  correct: boolean;
  /** What the player clicked or typed instead, if wrong */
  given?: string;
}

export interface RoundResult {
  mode: Mode;
  answers: Answer[];
  /** Timed challenge only */
  score?: number;
  newBest?: boolean;
}

type Screen = { name: 'home' } | { name: 'play'; mode: Mode; items: Item[]; round: number } | { name: 'results'; result: RoundResult };

interface GameState {
  screen: Screen;
  /** Start a mode. `items` is the pool to ask from (already filtered to the chosen categories). */
  start: (mode: Mode, items: Item[]) => void;
  finish: (result: RoundResult) => void;
  home: () => void;
}

let roundCounter = 0;

export const useGame = create<GameState>()((set) => ({
  screen: { name: 'home' },
  start: (mode, items) => set({ screen: { name: 'play', mode, items, round: ++roundCounter } }),
  finish: (result) => set({ screen: { name: 'results', result } }),
  home: () => set({ screen: { name: 'home' } }),
}));
