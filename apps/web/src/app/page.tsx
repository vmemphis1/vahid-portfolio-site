import Link from 'next/link';
import { Fragment } from 'react';
import { AskInput } from '@/components/ask-input';
import { Container, cx, delay, Section } from '@/components/ui';
import { WorkList } from '@/components/work-list';
import { getContent } from '@/lib/content';
import { toWorkItem } from '@/lib/work';

// Regenerated in the background at most once an hour, or straight away when content changes.
export const revalidate = 3600;

/** When the name's first letter starts, in milliseconds. */
const NAME_START_MS = 60;
/** The step between one letter and the next. Long names use a shorter one so the name never drags. */
const LETTER_MS = 45;
/** The longest the letters may take to get going, first to last. */
const NAME_SPREAD_MS = 650;
/** The extra pause between words. */
const WORD_GAP_MS = 90;
/** How long the name has to itself after its last letter starts, before the rest of the page joins in. */
const NAME_HOLD_MS = 320;

/** Splits the headline into words of letters, each with the moment it starts. */
function timeName(parts: readonly string[]) {
  const words = parts.flatMap((part, p) => part.split(' ').map((word) => ({ word, muted: p > 0 })));
  const letters = words.reduce((n, w) => n + w.word.length, 0);
  const step = Math.min(LETTER_MS, NAME_SPREAD_MS / Math.max(1, letters - 1));
  let at = NAME_START_MS - step;
  const timed = words.map(({ word, muted }, w) => {
    if (w > 0) at += WORD_GAP_MS;
    return { muted, letters: [...word].map((char) => ({ char, at: (at += step) })) };
  });
  return { words: timed, last: at };
}

/**
 * The name, letter by letter. Each letter rolls up from behind a line below its word and tilts upright as it lands,
 * one after another. Screen readers get the name as plain text.
 */
function Name({ parts, words }: { parts: readonly string[]; words: ReturnType<typeof timeName>['words'] }) {
  return (
    <h1 className="text-[2.3rem] leading-[1.12] font-normal tracking-[-0.022em] text-balance sm:text-[3.1rem]">
      <span className="sr-only">{parts.join(' ')}</span>
      <span aria-hidden>
        {words.map(({ muted, letters }, w) => (
          <Fragment key={w}>
            {w > 0 ? ' ' : null}
            <span data-kern className={cx('name-word', muted && 'text-ink-3')}>
              {letters.map(({ char, at }, i) => (
                // The intro script adds a margin to restore kerning before React hydrates, so the style may differ.
                <span key={i} className="name-letter" style={delay(at)} suppressHydrationWarning>
                  {char}
                </span>
              ))}
            </span>
          </Fragment>
        ))}
      </span>
    </h1>
  );
}

export default async function HomePage() {
  const { content } = await getContent();
  const { profile } = content;
  const featured = content.projects.filter((p) => p.featured);
  const github = profile.links.find((l) => l.label === 'GitHub');
  const name = timeName(profile.headline);
  const after = name.last + NAME_HOLD_MS;

  return (
    <Container>
      <section className="pt-20 pb-4 sm:pt-28">
        <Name parts={profile.headline} words={name.words} />
        <p className="rise mt-8 text-[17px] text-ink-2" style={delay(after)}>
          {profile.role} in {profile.location.split(',')[0]}.{profile.education ? ` ${profile.education}.` : null}
        </p>
        <div className="rise mt-12" style={delay(after + 80)}>
          <AskInput />
        </div>
      </section>

      <Section id="work" title="Selected work">
        <WorkList items={featured.map(toWorkItem)} />
        <p data-reveal className="mt-6 text-[16px]">
          <Link href="/projects" className="link-under text-ink-2 transition-colors hover:text-ink">
            All work
          </Link>
        </p>
      </Section>

      <Section id="about" title="About">
        {profile.about.map((paragraph, i) => (
          <p key={i} data-reveal className={cx('text-[19px] leading-[1.65] text-pretty', i > 0 && 'mt-5')}>
            {paragraph}
          </p>
        ))}
        <p data-reveal className="mt-6 text-[16px] leading-relaxed text-ink-2">
          {profile.stack.join(', ')}.
        </p>
      </Section>

      <Section id="elsewhere" title="Elsewhere">
        <ul data-reveal className="flex flex-wrap gap-x-7 gap-y-2 text-[18px]">
          {github ? (
            <li>
              <a href={github.href} target="_blank" rel="noopener noreferrer" className="link-under">
                GitHub
              </a>
            </li>
          ) : null}
          <li>
            <Link href="/contact" className="link-under">
              Contact
            </Link>
          </li>
        </ul>
      </Section>
    </Container>
  );
}
