type TimedWord = { start?: number; end?: number; startMs: number; endMs: number };

export function ReadalongText({ text, words, elapsedMs, readingClassName }: { text: string; words?: TimedWord[]; elapsedMs?: number; readingClassName?: string }) {
  const active = elapsedMs === undefined ? undefined : words?.find((word) => elapsedMs >= word.startMs && elapsedMs <= word.endMs);
  if (!active || active.start === undefined || active.end === undefined) return <>{text}</>;
  return <>{text.slice(0, active.start)}<span className={readingClassName}>{text.slice(active.start, active.end)}</span>{text.slice(active.end)}</>;
}
