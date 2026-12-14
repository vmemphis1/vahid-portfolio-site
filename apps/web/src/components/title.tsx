import { Fragment } from 'react';
import { cx, delay } from './ui';

/** When the first item of a page's entrance starts, and the step between items, matching .rise in globals.css. */
const FIRST_MS = 60;
const STEP_MS = 80;
/** The step between one letter and the next. Long titles use a shorter one so they never drag. */
const LETTER_MS = 45;
/** The longest the letters may take to get going, first to last. */
const SPREAD_MS = 650;
/** How long a page title has to itself after its last letter starts, before what follows joins in. */
export const TITLE_HOLD_MS = 200;

export interface TimedTitle {
  /** The whole title as plain text. */
  text: string;
  words: { muted: boolean; letters: { char: string; at: number }[] }[];
  /** When the last letter starts, in milliseconds. */
  last: number;
}

/**
 * Splits a title into words of letters, each with the moment it starts, the first at `start` milliseconds. Words
 * pause for two letters' steps between them. Given several parts, the words after the first part are muted.
 */
export function timeTitle(parts: string | readonly string[], start: number): TimedTitle {
  const list = typeof parts === 'string' ? [parts] : parts;
  const words = list.flatMap((part, p) => part.split(' ').filter(Boolean).map((word) => ({ chars: [...word], muted: p > 0 })));
  const letters = words.reduce((n, w) => n + w.chars.length, 0);
  const step = Math.min(LETTER_MS, SPREAD_MS / Math.max(1, letters - 1 + 2 * (words.length - 1)));
  let at = start - step;
  const timed = words.map(({ chars, muted }, w) => {
    if (w > 0) at += 2 * step;
    return { muted, letters: chars.map((char) => ({ char, at: (at += step) })) };
  });
  return { text: list.join(' '), words: timed, last: at };
}

/**
 * A title, letter by letter, to go inside its heading. Each letter rolls up from behind a line below its word and
 * tilts upright as it lands, one after another. Screen readers get the title as plain text.
 */
export function TitleLetters({ title }: { title: TimedTitle }) {
  return (
    <>
      <span className="sr-only">{title.text}</span>
      <span aria-hidden>
        {title.words.map(({ muted, letters }, w) => (
          <Fragment key={w}>
            {w > 0 ? ' ' : null}
            <span data-kern className={cx('title-word', muted && 'text-ink-3')}>
              {letters.map(({ char, at }, i) => (
                // The intro script adds a margin to restore kerning before React hydrates, so the style may differ.
                <span key={i} className="title-letter" style={delay(at)} suppressHydrationWarning>
                  {char}
                </span>
              ))}
            </span>
          </Fragment>
        ))}
      </span>
    </>
  );
}

const titleStart = (index: number) => FIRST_MS + index * STEP_MS;

/**
 * When what follows a page title should start, in milliseconds, so it waits for the title's letters. `index` is
 * the title's position in its page's entrance, as given to PageTitle.
 */
export const afterTitle = (text: string, index = 0) => timeTitle(text, titleStart(index)).last + TITLE_HOLD_MS;

/** The page heading. Its letters roll in first in the page's entrance, unless `index` puts them later. */
export function PageTitle({ children, className, index = 0 }: { children: string; className?: string; index?: number }) {
  return (
    <h1 className={cx('text-[2.6rem] leading-[1.08] font-normal tracking-[-0.02em] text-balance sm:text-[3.4rem]', className)}>
      <TitleLetters title={timeTitle(children, titleStart(index))} />
    </h1>
  );
}
