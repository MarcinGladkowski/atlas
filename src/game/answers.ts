import type { Item } from '../types';
import { shuffle } from './srs';

/** Words that may be left out when typing a name. */
const GENERIC = new Set([
  'lake', 'mount', 'mountains', 'mountain', 'mts', 'desert', 'river', 'sea', 'ocean', 'gulf', 'of', 'the',
  'strait', 'channel', 'bight', 'plateau', 'delta', 'island', 'islands', 'basin', 'valley',
  'jezioro', 'gora', 'gory', 'pustynia', 'rzeka', 'morze', 'ocean', 'zatoka', 'ciesnina', 'kanal',
  'wyzyna', 'delta', 'wyspa', 'wyspy', 'kotlina',
]);

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ł/g, 'l')
    .replace(/\(.*?\)/g, ' ')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripGeneric(s: string): string {
  return s
    .split(' ')
    .filter((w) => !GENERIC.has(w))
    .join(' ');
}

function levenshtein(a: string, b: string): number {
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length];
}

/** Every accepted spelling of an item, normalized. */
function variants(item: Item): string[] {
  const names = [item.en, item.pl];
  // Names in parentheses also count, e.g. "Lake Malawi (Niasa)" accepts "Niasa".
  for (const n of [item.en, item.pl]) {
    const m = n.match(/\((.*?)\)/);
    if (m) names.push(m[1]);
  }
  const out = new Set<string>();
  for (const n of names) {
    const norm = normalize(n);
    out.add(norm);
    const stripped = stripGeneric(norm);
    if (stripped) out.add(stripped);
  }
  return [...out];
}

/** True if a typed answer is close enough to the item's name (in either language). */
export function matchesTyped(input: string, item: Item): boolean {
  const typed = normalize(input);
  if (!typed) return false;
  const typedStripped = stripGeneric(typed) || typed;
  return variants(item).some((v) => {
    for (const t of [typed, typedStripped]) {
      if (t === v) return true;
      const tolerance = v.length >= 9 ? 2 : v.length >= 5 ? 1 : 0;
      if (tolerance && levenshtein(t, v) <= tolerance) return true;
    }
    return false;
  });
}

function dist(a: Item, b: Item): number {
  const dx = (a.label[0] - b.label[0]) * Math.cos((a.label[1] * Math.PI) / 180);
  const dy = a.label[1] - b.label[1];
  return dx * dx + dy * dy;
}

/**
 * Multiple choice options: the answer, two nearby places of the same category
 * (so neighbours can be told apart) and one random one.
 */
export function makeChoices(answer: Item, pool: Item[], n = 4): Item[] {
  const others = pool.filter((i) => i.cat === answer.cat && i.key !== answer.key);
  const near = [...others].sort((a, b) => dist(a, answer) - dist(b, answer)).slice(0, 5);
  const picked = shuffle(near).slice(0, 2);
  const rest = shuffle(others.filter((o) => !picked.includes(o)));
  while (picked.length < n - 1 && rest.length) picked.push(rest.pop()!);
  return shuffle([answer, ...picked]);
}
