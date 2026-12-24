import { getProject } from '@/lib/content';
import { isLive, type LiveCheck } from '@/lib/live';

/** How long one check is shared between visitors. */
const FRESH_SECONDS = 60;

/** The latest check of each project. Only projects with a public site get an entry, so it stays small. */
const latest = new Map<string, { at: number; live: Promise<boolean> }>();

/**
 * Whether a project's public site is answering right now. The CDN shares one answer for a minute, and so does this
 * function, so adding a query string to get past the CDN cannot make it flood the site with requests.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const url = (await getProject(slug))?.project.demoUrl;
  if (!url) return Response.json({ error: 'No public site for this project' }, { status: 404 });

  const now = Date.now();
  let check = latest.get(slug);
  if (!check || now - check.at >= FRESH_SECONDS * 1000) {
    check = { at: now, live: isLive(url) };
    latest.set(slug, check);
  }
  const body: LiveCheck = { live: await check.live };
  return Response.json(body, { headers: { 'Cache-Control': `public, max-age=0, s-maxage=${FRESH_SECONDS}` } });
}
