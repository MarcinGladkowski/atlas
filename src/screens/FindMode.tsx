import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { pickItems } from '../game/srs';
import { itemName, useT } from '../i18n';
import { useGame, type Answer } from '../store/game';
import { useMapConfig } from '../store/map';
import { useProgress } from '../store/progress';
import { useSettings } from '../store/settings';
import { ALL_CATEGORIES, type Item, type Mark, type RegionData } from '../types';
import { Button, ProgressDots, QuestionCard } from '../components/ui';
import type { MapLabel } from '../components/MapView';

interface Feedback {
  correct: boolean;
  given?: Item;
}

/**
 * "Find on map": the player is given a name and clicks the place.
 * With `timed`, it becomes the timed challenge: endless questions until the clock runs out.
 */
export function FindMode({ items, timed }: { data: RegionData; items: Item[]; timed: boolean }) {
  const t = useT();
  const lang = useSettings((s) => s.lang);
  const count = useSettings((s) => s.count);
  const seconds = useSettings((s) => s.timedSeconds);
  const regionId = useSettings((s) => s.region);
  const record = useProgress((s) => s.record);
  const setBest = useProgress((s) => s.setBest);
  const best = useProgress((s) => s.best);
  const finish = useGame((s) => s.finish);
  const configure = useMapConfig((s) => s.configure);

  const cats = useMemo(() => ALL_CATEGORIES.filter((c) => items.some((i) => i.cat === c)), [items]);
  const bestKey = `${regionId}|${cats.join(',')}|${seconds}`;

  // The question list. Timed mode refills it whenever it runs low.
  const [queue, setQueue] = useState<Item[]>(() =>
    pickItems(items, useProgress.getState().stats, timed ? Math.min(items.length, 15) : count),
  );
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [endsAt] = useState(() => Date.now() + seconds * 1000);
  const [now, setNow] = useState(Date.now());
  const done = useRef(false);

  const target = queue[index];
  const timeLeft = Math.max(0, Math.ceil((endsAt - now) / 1000));

  const end = useCallback(
    (final: Answer[]) => {
      if (done.current) return;
      done.current = true;
      if (timed) {
        const score = final.filter((a) => a.correct).length;
        const newBest = setBest(bestKey, score);
        finish({ mode: 'timed', answers: final, score, newBest });
      } else {
        finish({ mode: 'find', answers: final });
      }
    },
    [timed, setBest, bestKey, finish],
  );

  const advance = useCallback(() => {
    setFeedback(null);
    if (!timed && index + 1 >= queue.length) {
      end(answers);
      return;
    }
    if (timed && index + 3 >= queue.length) {
      // Refill, avoiding the places that are coming up next.
      const upcoming = new Set(queue.slice(index + 1).map((i) => i.key));
      const recent = new Set(queue.slice(Math.max(0, index - 8)).map((i) => i.key));
      const fresh = items.filter((i) => !upcoming.has(i.key) && (!recent.has(i.key) || items.length < 12));
      setQueue((q) => [...q, ...pickItems(fresh.length ? fresh : items, useProgress.getState().stats, 10)]);
    }
    setIndex((i) => i + 1);
  }, [timed, index, queue, answers, items, end]);

  const answer = useCallback(
    (hits: Item[] | null) => {
      if (!target || feedback || done.current) return;
      let correct = false;
      let given: Item | undefined;
      if (hits) {
        if (!hits.length) return; // clicked nothing selectable: ignore
        correct = hits.some((h) => h.key === target.key);
        given = correct ? undefined : (hits.find((h) => h.cat === target.cat) ?? hits[0]);
      }
      record(target.key, correct);
      const next = [...answers, { item: target, correct, given: given ? itemName(given, lang) : undefined }];
      setAnswers(next);
      setFeedback({ correct, given });
    },
    [target, feedback, record, answers, lang],
  );

  // Auto-advance: quickly after a correct answer, and in timed mode after a wrong one too.
  useEffect(() => {
    if (!feedback) return;
    if (feedback.correct || timed) {
      const id = setTimeout(advance, feedback.correct ? (timed ? 450 : 900) : 1300);
      return () => clearTimeout(id);
    }
  }, [feedback, timed, advance]);

  // Clock for the timed challenge.
  useEffect(() => {
    if (!timed) return;
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, [timed]);
  useEffect(() => {
    if (timed && timeLeft === 0) end(answers);
  }, [timed, timeLeft, answers, end]);

  // Enter / space moves on after a mistake.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (feedback && !feedback.correct && !timed && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        advance();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [feedback, timed, advance]);

  // Tell the map what to show.
  useEffect(() => {
    const marks: Record<string, Mark> = {};
    const labels: MapLabel[] = [];
    if (feedback && target) {
      marks[target.key] = feedback.correct ? 'correct' : 'target';
      labels.push({ item: target, text: itemName(target, lang), tone: feedback.correct ? 'correct' : 'target' });
      if (feedback.given) {
        marks[feedback.given.key] = 'wrong';
        labels.push({ item: feedback.given, text: itemName(feedback.given, lang), tone: 'wrong' });
      }
    }
    configure({ active: cats, hover: !feedback, marks, labels, onPick: answer });
  }, [feedback, target, cats, lang, answer, configure]);

  if (!target) return null;

  return (
    <QuestionCard>
      <div className="mb-2 flex items-center justify-between gap-3 text-xs font-semibold text-stone-500">
        {timed ? (
          <>
            <span>
              {t.score}: <b className="text-base text-stone-800">{answers.filter((a) => a.correct).length}</b>
              {best[bestKey] ? <span className="ml-2">({t.best}: {best[bestKey]})</span> : null}
            </span>
            <span className={`tabular-nums text-base ${timeLeft <= 10 ? 'text-red-600' : 'text-stone-800'}`}>⏱ {timeLeft}{t.seconds}</span>
          </>
        ) : (
          <>
            <span>
              {index + 1} {t.of} {queue.length}
            </span>
            <span>{t.clickMap}</span>
          </>
        )}
      </div>
      {!timed && <ProgressDots total={queue.length} index={index} results={answers.map((a) => a.correct)} />}

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs uppercase tracking-wide text-stone-500">
            {t.find} · {t.kinds[target.kind] ?? target.kind}
          </div>
          <div className="font-display text-2xl font-bold leading-tight">{itemName(target, lang)}</div>
        </div>
        {!feedback && (
          <Button variant="ghost" onClick={() => answer(null)}>
            {t.skip}
          </Button>
        )}
        {feedback && !feedback.correct && !timed && <Button onClick={advance}>{t.next} ↵</Button>}
      </div>

      {feedback && (
        <div className={`mt-2 text-sm font-semibold ${feedback.correct ? 'text-emerald-600' : 'text-red-600'}`}>
          {feedback.correct ? t.correct : t.wrong}
          {!feedback.correct && feedback.given && (
            <span className="font-normal text-stone-600">
              {' '}
              {t.youClicked}: <b>{itemName(feedback.given, lang)}</b>.
            </span>
          )}
        </div>
      )}
      {!feedback && target.tiny && <div className="mt-1 text-xs text-stone-500">{t.zoomTip}</div>}
    </QuestionCard>
  );
}
