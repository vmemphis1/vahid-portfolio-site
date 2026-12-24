import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { repoUrl, type MediaItem, type ProjectStatus } from '@portfolio/content';
import { IntentLink } from '@/components/intent-link';
import { LiveLink } from '@/components/live-link';
import { CountUp } from '@/components/motion';
import { MULTI_CLOUD_SLUG, MultiCloudDetails } from '@/components/multi-cloud-details';
import { afterTitle, PageTitle } from '@/components/title';
import { Container, delay, ExternalLink } from '@/components/ui';
import { ZoomImage } from '@/components/zoom-image';
import { getContent, getProject } from '@/lib/content';
import { mediaSrcSet, mediaUrl, mediaUrlAtLeast } from '@/lib/media';
import { softLabel, splitLead } from '@/lib/work';

export const revalidate = 3600;

const statusLabel: Record<ProjectStatus, string> = { live: 'Live', active: 'In progress', complete: 'Complete' };

export async function generateStaticParams() {
  const { content } = await getContent();
  return content.projects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const found = await getProject(slug);
  if (!found) return {};
  const { project } = found;
  const image = project.media[0];
  return {
    title: project.title,
    description: project.tagline,
    alternates: { canonical: `/projects/${project.slug}` },
    openGraph: {
      title: project.title,
      description: project.tagline,
      ...(image && !mediaUrl(image.src).startsWith('/') ? { images: [{ url: mediaUrlAtLeast(image, 1200), alt: image.alt }] } : {}),
    },
  };
}

// How wide a figure is shown: the 40rem column, less the page margins on narrow screens.
const WIDE_SIZES = '(min-width: 44rem) 40rem, (min-width: 40rem) calc(100vw - 4rem), calc(100vw - 3rem)';
const TALL_SIZES = '(min-width: 25rem) 22rem, calc(100vw - 3rem)';

function Figure({ item }: { item: MediaItem }) {
  // Tall screenshots, such as phone views, would fill the screen at full column width, so they are narrower and
  // centred in the column.
  const tall = item.height > item.width;
  return (
    <figure data-reveal className={tall ? 'mx-auto max-w-[22rem]' : undefined}>
      <ZoomImage
        src={mediaUrlAtLeast(item, 1400)}
        srcSet={mediaSrcSet(item)}
        sizes={tall ? TALL_SIZES : WIDE_SIZES}
        alt={item.alt}
        width={item.width}
        height={item.height}
      />
      {item.caption ? <figcaption className="mt-3 text-[15px] leading-snug text-ink-3">{item.caption}</figcaption> : null}
    </figure>
  );
}

export default async function ProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const found = await getProject(slug);
  if (!found) notFound();
  const { project, projects } = found;

  const index = projects.findIndex((p) => p.slug === project.slug);
  const previous = index > 0 ? projects[index - 1] : null;
  const next = index < projects.length - 1 ? projects[index + 1] : null;
  const code = repoUrl(project);
  // The title rolls in after the breadcrumb, and the rest of the header follows once its letters are under way.
  const after = afterTitle(project.title, 1);

  return (
    <Container className="pt-14 sm:pt-20">
      <nav aria-label="Breadcrumb" className="rise">
        <IntentLink href="/projects" className="group inline-flex items-baseline gap-1.5 text-[15px] text-ink-3 transition-colors hover:text-ink">
          <span aria-hidden className="transition-transform duration-500 group-hover:-translate-x-1">
            ←
          </span>
          Work
        </IntentLink>
      </nav>

      <header className="pt-10">
        <PageTitle index={1}>{project.title}</PageTitle>
        <p className="rise mt-5 text-[20px] leading-snug text-pretty text-ink-2" style={delay(after)}>
          {project.tagline}
        </p>
        <ul className="rise mt-8 flex flex-wrap gap-x-6 gap-y-2 text-[15px] text-ink-3" style={delay(after + 80)}>
          <li className="tabular">{project.year}</li>
          <li>{project.category}</li>
          {/* A project with a public site shows whether it is up in its link instead. */}
          {project.status === 'live' && project.demoUrl ? null : <li>{statusLabel[project.status]}</li>}
          {code ? (
            <li>
              <ExternalLink href={code} className="text-ink">
                Code
              </ExternalLink>
            </li>
          ) : null}
          {project.demoUrl ? (
            <li>
              <LiveLink slug={project.slug} href={project.demoUrl} />
            </li>
          ) : null}
        </ul>
      </header>

      <div className="mt-14 space-y-5 text-[19px] leading-[1.65] text-pretty">
        {project.summary.map((paragraph, i) => (
          <p key={paragraph} className="rise" style={delay(after + 160 + i * 80)}>
            {paragraph}
          </p>
        ))}
      </div>

      {project.highlights.length > 0 ? (
        <dl className="mt-16 flex flex-wrap gap-x-12 gap-y-8 border-y border-line py-8">
          {project.highlights.map((h) => (
            <div key={h.label} data-reveal className="flex flex-col-reverse">
              <dt className="mt-2 text-[14px] text-ink-3">{softLabel(h.label)}</dt>
              <dd className="text-[2.4rem] leading-none tracking-[-0.02em] tabular">
                <CountUp value={h.value} />
              </dd>
            </div>
          ))}
        </dl>
      ) : null}

      <section aria-labelledby="findings" className="mt-16" data-reveal>
        <h2 id="findings" className="mb-2 text-[13px] tracking-[0.14em] text-ink-3 uppercase">
          Findings
        </h2>
        <ol>
          {project.takeaways.map((item, i) => {
            const [leadText, rest] = splitLead(item);
            return (
              <li key={item} data-reveal className="grid grid-cols-[2.25rem_minmax(0,1fr)] items-baseline border-b border-line py-5 text-[17px] leading-[1.6]">
                <span className="tabular text-[14px] text-ink-3">{String(i + 1).padStart(2, '0')}</span>
                <p className="text-pretty">
                  <strong className="font-semibold">{leadText}</strong> {rest}
                </p>
              </li>
            );
          })}
        </ol>
      </section>

      {project.slug === MULTI_CLOUD_SLUG ? <MultiCloudDetails /> : null}

      {project.media.length > 0 ? (
        <div className="mt-16 space-y-12">
          {project.media.map((item) => (
            <Figure key={item.src} item={item} />
          ))}
        </div>
      ) : null}

      <p className="mt-6 text-[15px] leading-relaxed text-ink-3" data-reveal>
        {project.tech.join(', ')}.
      </p>

      <nav aria-label="More work" data-reveal className="mt-24 grid grid-cols-2 gap-6">
        {previous ? (
          <IntentLink href={`/projects/${previous.slug}`} className="group">
            <span className="block text-[13px] tracking-[0.14em] text-ink-3 uppercase">Previous</span>
            <span className="mt-2 block text-[18px] leading-snug transition-transform duration-500 group-hover:-translate-x-1">{previous.title}</span>
          </IntentLink>
        ) : (
          <span />
        )}
        {next ? (
          <IntentLink href={`/projects/${next.slug}`} className="group text-right">
            <span className="block text-[13px] tracking-[0.14em] text-ink-3 uppercase">Next</span>
            <span className="mt-2 block text-[18px] leading-snug transition-transform duration-500 group-hover:translate-x-1">{next.title}</span>
          </IntentLink>
        ) : null}
      </nav>
    </Container>
  );
}
