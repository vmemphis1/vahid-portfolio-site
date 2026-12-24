import type { Metadata } from 'next';
import { caseStudies } from '@portfolio/content';
import { DemoStatus } from '@/components/demo-status';
import { IntentLink } from '@/components/intent-link';
import { CountUp } from '@/components/motion';
import { PageTitle } from '@/components/title';
import { Container, Section } from '@/components/ui';
import { getContent } from '@/lib/content';
import { publicDemos } from '@/lib/demos';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Case studies',
  description: 'Short case studies with measured results, and the live status of each public demo.',
  alternates: { canonical: '/case-studies' },
};

export default async function CaseStudiesPage() {
  const { content } = await getContent();
  const demos = publicDemos(content.projects);
  // A project can be unpublished in Supabase, so its case study is left out with it.
  const studies = caseStudies.flatMap((study) => {
    const project = content.projects.find((p) => p.slug === study.slug);
    return project ? [{ ...study, title: project.title }] : [];
  });

  return (
    <Container className="pt-20 sm:pt-28">
      <PageTitle>Case studies</PageTitle>
      <div className="mt-14 border-b border-line">
        {studies.map((study) => (
          <article key={study.slug} aria-labelledby={study.slug} className="border-t border-line pt-8 pb-10">
            <div data-reveal>
              <h2 id={study.slug} className="text-[22px] leading-snug text-balance">
                <IntentLink href={`/projects/${study.slug}`} className="link-sweep">
                  {study.title}
                </IntentLink>
              </h2>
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

      {demos.length > 0 ? (
        <Section id="demos" title="Live demos">
          <DemoStatus demos={demos} />
        </Section>
      ) : null}
    </Container>
  );
}
