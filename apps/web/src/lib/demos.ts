import type { Project } from '@portfolio/content';

/** One project with a public demo, as the case studies page lists it. */
export interface Demo {
  slug: string;
  title: string;
  url: string;
}

export interface DemoCheck {
  slug: string;
  up: boolean;
  /** How long the demo took to start answering, in milliseconds, or null when it did not answer properly. */
  ms: number | null;
}

export interface DemoHealth {
  checkedAt: string;
  demos: DemoCheck[];
}

/** How long a demo has to start answering before the attempt counts as failed. */
const TIMEOUT_MS = 5000;

export const publicDemos = (projects: Project[]): Demo[] =>
  projects.flatMap((p) => (p.demoUrl ? [{ slug: p.slug, title: p.title, url: p.demoUrl }] : []));

/** Opens a demo's front page as a visitor would and returns how long it took to start answering. */
async function visit(url: string): Promise<number> {
  const start = performance.now();
  const response = await fetch(url, {
    cache: 'no-store',
    headers: { Accept: 'text/html', 'User-Agent': 'portfolio-demo-check' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const ms = Math.round(performance.now() - start);
  // Only the status and timing matter, so the page itself is not downloaded.
  await response.body?.cancel();
  if (!response.ok) throw new Error(`answered ${response.status}`);
  return ms;
}

/** Tries a demo twice, so one dropped connection never shows a working demo as offline. */
async function checkDemo({ slug, url }: Demo): Promise<DemoCheck> {
  try {
    return { slug, up: true, ms: await visit(url).catch(() => visit(url)) };
  } catch (error) {
    console.warn(`Demo check failed for ${slug}:`, error instanceof Error ? error.message : error);
    return { slug, up: false, ms: null };
  }
}

export async function checkDemos(demos: Demo[]): Promise<DemoHealth> {
  const checks = await Promise.all(demos.map(checkDemo));
  return { checkedAt: new Date().toISOString(), demos: checks };
}
