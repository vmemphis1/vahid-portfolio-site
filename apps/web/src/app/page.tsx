import { IntentLink } from '@/components/intent-link';
import { AskInput } from '@/components/ask-input';
import { timeTitle, TitleLetters } from '@/components/title';
import { Container, cx, delay, Section } from '@/components/ui';
import { WorkList } from '@/components/work-list';
import { getContent } from '@/lib/content';
import { toWorkItem } from '@/lib/work';

// Regenerated in the background at most once an hour, or straight away when content changes.
export const revalidate = 3600;

/** When the name's first letter starts, in milliseconds. */
const NAME_START_MS = 60;
/** How long the name has to itself after its last letter starts, before the rest of the page joins in. */
const NAME_HOLD_MS = 320;
/** How many projects the home page lists. The Work page has the rest. */
const HOME_PROJECTS = 5;

export default async function HomePage() {
  const { content } = await getContent();
  const { profile } = content;
  const featured = content.projects.filter((p) => p.featured).slice(0, HOME_PROJECTS);
  const github = profile.links.find((l) => l.label === 'GitHub');
  const name = timeTitle(profile.headline, NAME_START_MS);
  const after = name.last + NAME_HOLD_MS;

  return (
    <Container>
      <section className="pt-20 pb-4 sm:pt-28">
        <h1 className="text-[2.3rem] leading-[1.12] font-normal tracking-[-0.022em] text-balance sm:text-[3.1rem]">
          <TitleLetters title={name} />
        </h1>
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
          <IntentLink href="/projects" className="link-under text-ink-2 transition-colors hover:text-ink">
            All work
          </IntentLink>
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
            <IntentLink href="/contact" className="link-under">
              Contact
            </IntentLink>
          </li>
        </ul>
      </Section>
    </Container>
  );
}
