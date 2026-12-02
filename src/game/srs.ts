/**
 * A small Leitner-style spaced repetition system.
 *
 * Every place sits in a box from 0 to MAX_BOX. A correct answer moves it up one box,
 * a wrong answer sends it back to box 0. When a round is built, places in low boxes
 * are much more likely to be picked, and places answered in the last few minutes
 * are pushed back so the same place does not come up again and again.
 */
import type { Item } from '../types';
import type { ItemStat } from '../store/progress';

export const MAX_BOX = 5;

export function nextBox(box: number, correct: boolean): number {
  return correct ? Math.min(MAX_BOX, box + 1) : 0;
}

/** How much a place "wants" to be asked. */
export function weight(stat: ItemStat | undefined, now = Date.now()): number {
  if (!stat) return 6; // never seen: high priority, but below a fresh mistake
  let w = 2 ** (MAX_BOX - stat.box); // box 0 → 32, box 5 → 1
  const minutes = (now - stat.last) / 60000;
  if (minutes < 2) w *= 0.15;
  else if (minutes < 10) w *= 0.5;
  return w;
}

/** Weighted random sample without replacement. */
export function pickItems(items: Item[], stats: Record<string, ItemStat>, count: number): Item[] {
  const pool = items.map((item) => ({ item, w: weight(stats[item.key]) }));
  const n = count <= 0 ? pool.length : Math.min(count, pool.length);
  const out: Item[] = [];
  for (let k = 0; k < n; k++) {
    const total = pool.reduce((a, p) => a + p.w, 0);
    let r = Math.random() * total;
    let idx = 0;
    while (idx < pool.length - 1 && r >= pool[idx].w) {
      r -= pool[idx].w;
      idx++;
    }
    out.push(pool[idx].item);
    pool.splice(idx, 1);
  }
  return out;
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
