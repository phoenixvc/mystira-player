import { useCallback, useEffect, useRef, useState } from 'react';
import styles from './LanguageExplorer.module.css';
import type { AgeGroupId } from '../engine/types';

type Locale = 'en' | 'af';
export type LanguagePair = {
  sceneId: string;
  lineIndex: number;
  en: { text: string; audioUrl: string; words?: { text: string; startMs: number; endMs: number; start?: number; end?: number }[] };
  af: { text: string; audioUrl: string; words?: { text: string; startMs: number; endMs: number; start?: number; end?: number }[] };
  links: { id?: string; en: string; af: string; enSpan?: { start: number; end: number }; afSpan?: { start: number; end: number } }[];
  soundSpelling?: Array<{
    id: string;
    word: string;
    ageGroups: AgeGroupId[];
    sound?: { groups: Array<{ text: string; clipUrl: string }>; blendClipUrl: string; wordClipUrl: string };
    spell?: Array<{ letter: string; clipUrl: string }>;
  }>;
};
type Props = { pair: LanguagePair; locale: Locale; ageGroupId?: AgeGroupId; muted: boolean; onExplore: () => void; registerStop?: (stop: (() => void) | undefined) => void };

function highlighted(text: string, phrase: string | undefined, range: { start: number; end: number } | undefined, activeWord: { index: number; start?: number; end?: number } | undefined) {
  const phraseStart = range?.start ?? (phrase ? text.toLowerCase().indexOf(phrase.toLowerCase()) : -1);
  const phraseEnd = range?.end ?? (phraseStart < 0 ? -1 : phraseStart + phrase!.length);
  let cursor = 0;
  const parts = [...text.matchAll(/\S+/gu)].map((match, index) => {
    const start = match.index;
    const end = start + match[0].length;
    const prefix = text.slice(cursor, start);
    cursor = end;
    const matched = phraseStart >= 0 && start < phraseEnd && end > phraseStart;
    const reading = activeWord && (activeWord.start !== undefined && activeWord.end !== undefined
      ? start < activeWord.end && end > activeWord.start : activeWord.index === index);
    return <span key={start}>{prefix}<span className={`${matched ? styles.matched : ''} ${reading ? styles.reading : ''}`}>{match[0]}</span></span>;
  });
  return <>{parts}{text.slice(cursor)}</>;
}

export function LanguageExplorer({ pair, locale, ageGroupId, muted, onExplore, registerStop }: Props) {
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState<Locale>();
  const [elapsedMs, setElapsedMs] = useState(0);
  const [selectedLink, setSelectedLink] = useState<number>();
  const [exercise, setExercise] = useState<{ id: string; kind: 'sound' | 'spell'; step: number }>();
  const audio = useRef<HTMLAudioElement | undefined>(undefined);

  const stopReplay = useCallback(() => {
    audio.current?.pause();
    audio.current = undefined;
    setPlaying(undefined);
    setElapsedMs(0);
    setExercise(undefined);
  }, []);

  useEffect(() => {
    registerStop?.(stopReplay);
    return () => { registerStop?.(undefined); stopReplay(); };
  }, [registerStop, stopReplay]);

  useEffect(() => { if (muted) stopReplay(); }, [muted, stopReplay]);

  useEffect(() => {
    if (exercise && !pair.soundSpelling?.some((item) => item.id === exercise.id && ageGroupId && item.ageGroups.includes(ageGroupId))) stopReplay();
  }, [ageGroupId, exercise, pair.soundSpelling, stopReplay]);

  useEffect(() => {
    stopReplay();
    setSelectedLink(undefined);
    setOpen(false);
  }, [pair, stopReplay]);

  function replay(language: Locale) {
    onExplore();
    stopReplay();
    if (muted) return;
    const sound = new Audio(pair[language].audioUrl);
    audio.current = sound;
    sound.onended = () => { if (audio.current === sound) setPlaying(undefined); };
    sound.onerror = () => { if (audio.current === sound) setPlaying(undefined); };
    sound.ontimeupdate = () => { if (audio.current === sound) setElapsedMs(sound.currentTime * 1000); };
    setPlaying(language);
    void sound.play().catch(() => { if (audio.current === sound) setPlaying(undefined); });
  }

  function playExercise(item: NonNullable<LanguagePair['soundSpelling']>[number], kind: 'sound' | 'spell') {
    onExplore();
    stopReplay();
    setSelectedLink(undefined);
    if (muted) return;
    const clips = kind === 'sound' && item.sound
      ? [...item.sound.groups.map((group) => group.clipUrl), item.sound.blendClipUrl, item.sound.wordClipUrl]
      : item.spell?.map((letter) => letter.clipUrl) ?? [];
    const playPart = (index: number) => {
      if (index >= clips.length) { setExercise(undefined); return; }
      const sound = new Audio(clips[index]);
      audio.current = sound;
      setExercise({ id: item.id, kind, step: index });
      sound.onended = () => { if (audio.current === sound) playPart(index + 1); };
      sound.onerror = () => { if (audio.current === sound) stopReplay(); };
      void sound.play().catch(() => { if (audio.current === sound) stopReplay(); });
    };
    playPart(0);
  }

  const selected = selectedLink === undefined ? undefined : pair.links[selectedLink];
  return <section className={styles.explorer} aria-label={locale === 'af' ? 'Vergelyk tale' : 'Compare languages'}>
    <button type="button" aria-expanded={open} onClick={() => { if (!open) onExplore(); setOpen((value) => !value); if (open) stopReplay(); }}>
      {locale === 'af' ? 'Vergelyk Engels en Afrikaans' : 'Compare English and Afrikaans'}
    </button>
    {open && <div className={styles.content}>
      <p className={styles.hint}>{locale === 'af' ? 'Luister na dieselfde gedagte in albei tale.' : 'Hear the same idea in both languages.'}</p>
      <div className={styles.sentences}>
        {(['en', 'af'] as const).map((language) => <div className={styles.sentence} key={language} lang={language === 'af' ? 'af-ZA' : 'en'}>
          <div className={styles.sentenceHead}><strong>{language === 'af' ? 'Afrikaans' : 'English'}</strong><button type="button" aria-label={language === 'af' ? 'Hoor Afrikaans weer' : 'Replay English'} aria-pressed={playing === language} disabled={muted} onClick={() => replay(language)}>{playing === language ? '◼' : '▶'} {language === 'af' ? 'Hoor weer' : 'Replay'}</button></div>
          <p>{highlighted(pair[language].text, selected?.[language], language === 'en' ? selected?.enSpan : selected?.afSpan, playing === language ? (() => {
            const index = pair[language].words?.findIndex((word) => elapsedMs >= word.startMs && elapsedMs <= word.endMs) ?? -1;
            return index < 0 ? undefined : { index, ...pair[language].words![index] };
          })() : undefined)}</p>
        </div>)}
      </div>
      {pair.links.length > 0 && <div className={styles.links}>
        <p>{locale === 'af' ? 'Tik ’n idee om te sien hoe dit vertaal.' : 'Tap an idea to see how it translates.'}</p>
        <div className={styles.linkList}>{pair.links.map((link, index) => <button type="button" key={link.id ?? `${link.en}:${link.af}`} aria-pressed={selectedLink === index} onClick={() => setSelectedLink((current) => current === index ? undefined : index)}>
          <span lang="en">{link.en}</span><span className={styles.srOnly}>{locale === 'af' ? ' beteken ' : ' means '}</span><span aria-hidden="true">↔</span><span lang="af-ZA">{link.af}</span>
        </button>)}</div>
      </div>}
      {ageGroupId && pair.soundSpelling?.some((item) => item.ageGroups.includes(ageGroupId)) && <div className={styles.soundSpelling}>
        {pair.soundSpelling.filter((item) => item.ageGroups.includes(ageGroupId)).map((item) => <div key={item.id} className={styles.wordTools}>
          <strong lang="af-ZA">{item.word}</strong>
          {item.sound && <button type="button" disabled={muted} aria-pressed={exercise?.id === item.id && exercise.kind === 'sound'} onClick={() => playExercise(item, 'sound')}>{locale === 'af' ? 'Klink dit uit' : 'Sound it out'}</button>}
          {item.spell && <button type="button" disabled={muted} aria-pressed={exercise?.id === item.id && exercise.kind === 'spell'} onClick={() => playExercise(item, 'spell')}>{locale === 'af' ? 'Spel' : 'Spell'}</button>}
          {exercise?.id === item.id && <span role="status">{exercise.kind === 'sound'
            ? exercise.step < (item.sound?.groups.length ?? 0) ? `${item.sound?.groups[exercise.step]?.text} · ${item.sound?.groups.map((group) => group.text).join(' · ')}`
              : exercise.step === item.sound?.groups.length ? (locale === 'af' ? 'Saamgevoeg' : 'Blend') : (locale === 'af' ? 'Hele woord' : 'Whole word')
            : `${locale === 'af' ? 'Letter' : 'Letter'} ${item.spell?.[exercise.step]?.letter}`}</span>}
        </div>)}
      </div>}
    </div>}
  </section>;
}
