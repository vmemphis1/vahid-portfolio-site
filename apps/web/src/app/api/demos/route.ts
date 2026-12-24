import { getContent } from '@/lib/content';
import { checkDemos, publicDemos, type DemoHealth } from '@/lib/demos';

/** How long one check is shared between visitors. */
const FRESH_SECONDS = 60;

let latest: { at: number; health: Promise<DemoHealth> } | null = null;

const check = async (): Promise<DemoHealth> => checkDemos(publicDemos((await getContent()).content.projects));

/**
 * Whether each public demo is answering right now. The CDN shares one answer for a minute, and so does this
 * function, so adding a query string to get past the CDN cannot make it flood the demos with requests.
 */
export async function GET() {
  const now = Date.now();
  if (!latest || now - latest.at >= FRESH_SECONDS * 1000) latest = { at: now, health: check() };
  return Response.json(await latest.health, {
    headers: { 'Cache-Control': `public, max-age=0, s-maxage=${FRESH_SECONDS}` },
  });
}
