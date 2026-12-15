import { config } from './config';

/**
 * IndexNow tells Bing, Yandex, Seznam, Naver and other participating search engines that pages changed,
 * so they recrawl within minutes instead of waiting for their next visit. Google does not take part and
 * keeps using the sitemap.
 *
 * The key is public by design: search engines confirm ownership by fetching it from
 * https://<site>/<key>.txt, which is the matching file in apps/web/public. To rotate it, rename that file
 * and change this constant together. A test checks the two match.
 */
export const INDEXNOW_KEY = '42ae41b3793a37e641ba3aa78a3e3b41';

const ENDPOINT = 'https://api.indexnow.org/indexnow';

/** Only the production site on a real domain should notify search engines, never previews or local builds. */
export function indexNowEnabled(siteUrl: string = config.siteUrl, env: string | undefined = process.env.VERCEL_ENV): boolean {
  if (env !== 'production') return false;
  try {
    const { protocol, hostname } = new URL(siteUrl);
    return protocol === 'https:' && hostname !== 'localhost' && !hostname.endsWith('.vercel.app');
  } catch {
    return false;
  }
}

/**
 * Submits up to 10,000 URLs on the site's own host in one request. Returns the HTTP status, or null when
 * nothing was sent. Failures are logged rather than thrown, because a search engine hint must never break
 * the request that triggered it.
 */
export async function submitToIndexNow(urls: string[], siteUrl: string = config.siteUrl): Promise<number | null> {
  const host = new URL(siteUrl).host;
  const urlList = [...new Set(urls)].filter((url) => {
    try {
      return new URL(url).host === host;
    } catch {
      return false;
    }
  });
  if (urlList.length === 0) return null;
  try {
    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host, key: INDEXNOW_KEY, keyLocation: `${siteUrl}/${INDEXNOW_KEY}.txt`, urlList: urlList.slice(0, 10_000) }),
      signal: AbortSignal.timeout(10_000),
    });
    // 200 and 202 both mean accepted. 202 means the key is still being verified.
    if (!response.ok) console.warn(`IndexNow answered ${response.status} for ${urlList.length} URLs`);
    return response.status;
  } catch (error) {
    console.warn('IndexNow submission failed:', error instanceof Error ? error.message : error);
    return null;
  }
}
