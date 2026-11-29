export type TimedWord = { start?: number; end?: number; startMs: number; endMs: number };

/** A timed word may end this long after the clip's reported duration (decoder rounding). */
const END_TOLERANCE_MS = 100;

/**
 * Timing is only shown when it fits the clip actually playing. Timing that runs past the end of the clip,
 * or that finishes before half of it, was made for a different or re-recorded clip, so the highlight is
 * suppressed rather than drifting. When the duration is not yet known the host's verified flag stands.
 */
export function timingFitsClip(words: TimedWord[] | undefined, durationMs: number | undefined): boolean {
  if (!words?.length) return false;
  if (durationMs === undefined || !Number.isFinite(durationMs) || durationMs <= 0) return true;
  const last = words[words.length - 1]!.endMs;
  return last <= durationMs + END_TOLERANCE_MS && last >= durationMs / 2;
}

const wordCharacter = (character: string | undefined) => character !== undefined && /[\p{L}\p{N}]/u.test(character);

/** Finds `word` at or after `from` without splitting a longer word: 'a' must not match inside 'start'. */
function wholeWordIndex(text: string, word: string, from: number): number {
  for (let index = text.indexOf(word, from); index >= 0; index = text.indexOf(word, index + 1)) {
    const splitsBefore = wordCharacter(word[0]) && wordCharacter(text[index - 1]);
    const splitsAfter = wordCharacter(word[word.length - 1]) && wordCharacter(text[index + word.length]);
    if (!splitsBefore && !splitsAfter) return index;
  }
  return -1;
}

/**
 * Maps a Step line's wordTimings onto exact text offsets, in order. Any word that cannot be found after
 * the previous one, or any timing that goes backwards, rejects the whole line: no approximate highlight.
 */
export function wordsFromLineTimings(text: string, timings: { word: string; startMs: number; endMs: number }[] | undefined): TimedWord[] | undefined {
  if (!timings?.length) return undefined;
  let cursor = 0;
  let previousEnd = 0;
  const result: TimedWord[] = [];
  for (const timing of timings) {
    const word = timing.word.trim();
    const start = word ? wholeWordIndex(text, word, cursor) : -1;
    if (start < 0 || !Number.isFinite(timing.startMs) || !Number.isFinite(timing.endMs)
      || timing.startMs < previousEnd || timing.endMs <= timing.startMs) return undefined;
    cursor = start + word.length;
    previousEnd = timing.endMs;
    result.push({ start, end: cursor, startMs: timing.startMs, endMs: timing.endMs });
  }
  return result;
}

export function ReadalongText({ text, words, elapsedMs, durationMs, readingClassName }: { text: string; words?: TimedWord[]; elapsedMs?: number; durationMs?: number; readingClassName?: string }) {
  const usable = timingFitsClip(words, durationMs) ? words : undefined;
  const active = elapsedMs === undefined ? undefined : usable?.find((word) => elapsedMs >= word.startMs && elapsedMs <= word.endMs);
  if (!active || active.start === undefined || active.end === undefined) return <>{text}</>;
  return <>{text.slice(0, active.start)}<span className={readingClassName}>{text.slice(active.start, active.end)}</span>{text.slice(active.end)}</>;
}
