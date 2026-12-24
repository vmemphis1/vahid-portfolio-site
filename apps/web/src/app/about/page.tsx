import type { Metadata } from 'next';
import { caseStudies, profile } from '@portfolio/content';
import { DemoStatus } from '@/components/demo-status';
import { IntentLink } from '@/components/intent-link';
import { CountUp } from '@/components/motion';
import { afterTitle, PageTitle } from '@/components/title';
import { Container, cx, delay, Section } from '@/components/ui';
import { getContent } from '@/lib/content';
import { publicDemos } from '@/lib/demos';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'About',
  description: `About ${profile.name}, with the live status of each public demo and short case studies with measured results.`,
  alternates: { canonical: '/about' },
};

const TITLE = 'About';

export default async function AboutPage() {
  const { content } = await getContent();
  const demos = publicDemos(content.projects);
  // A project can be unpublished in Supabase, so its case study is left out with it.
  const studies = caseStudies.flatMap((study) => {
    const project = content.projects.find((p) => p.slug === study.slug);
    return project ? [{ ...study, title: project.title }] : [];
  });
  const after = afterTitle(TITLE);

  return (
    <Container className="pt-20 sm:pt-28">
      <PageTitle>{TITLE}</PageTitle>
      <div className="mt-14 space-y-5 text-[19px] leading-[1.65] text-pretty">
        {profile.about.map((paragraph, i) => (
          <p key={paragraph} className="rise" style={delay(after + i * 80)}>
            {paragraph}
          </p>
        ))}
      </div>

      {demos.length > 0 ? (
        <Section id="demos" title="Live demos">
          <DemoStatus demos={demos} />
        </Section>
      ) : null}

      <Section id="case-studies" title="Case studies">
        <div className="border-b border-line">
          {studies.map((study, i) => (
            <article key={study.slug} aria-labelledby={study.slug} className={cx('border-t border-line pb-10', i === 0 ? 'pt-7' : 'pt-9')}>
              <div data-reveal>
                <h3 id={study.slug} className="text-[22px] leading-snug text-balance">
                  <IntentLink href={`/projects/${study.slug}`} className="link-sweep">
                    {study.title}
                  </IntentLink>
                </h3>
                <div className="mt-3 space-y-3 text-[17px] leading-[1.6] text-pretty text-ink-2">
                  {study.body.map((paragraph) => (
                    <p key={paragraph}>{paragraph}</p>
                  ))}
                </div>
              </div>
              {/* Rows on a phone, with each figure beside its label, and three columns from there up. */}
              <dl data-reveal className="mt-7 grid gap-x-8 gap-y-3 sm:grid-cols-3">
                {study.outcomes.map((outcome) => (
                  <div key={outcome.label} className="flex flex-row-reverse items-baseline justify-end gap-4 sm:flex-col-reverse sm:items-start sm:gap-2">
                    <dt className="text-[14px] leading-snug text-pretty text-ink-3">{outcome.label}</dt>
                    <dd className="w-[7rem] shrink-0 text-[1.7rem] leading-none tracking-[-0.02em] tabular sm:w-auto sm:text-[1.9rem]">
                      <CountUp value={outcome.value} />
                    </dd>
                  </div>
                ))}
              </dl>
            </article>
          ))}
        </div>
      </Section>
    </Container>
  );
}
