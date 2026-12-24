/** What /api/live/<slug> answers. */
export interface LiveCheck {
  live: boolean;
}

/** How long a site has to start answering before the attempt counts as failed. */
const TIMEOUT_MS = 5000;

/** Opens a site's front page as a visitor would. Only the status matters, so the page itself is not downloaded. */
async function visit(url: string): Promise<void> {
  const response = await fetch(url, {
    cache: 'no-store',
    headers: { Accept: 'text/html', 'User-Agent': 'portfolio-live-check' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  await response.body?.cancel();
  if (!response.ok) throw new Error(`answered ${response.status}`);
}

/** Whether a site is answering. It tries twice, so one dropped connection never shows a working site as offline. */
export async function isLive(url: string): Promise<boolean> {
  try {
    await visit(url).catch(() => visit(url));
    return true;
  } catch (error) {
    console.warn(`Live check failed for ${url}:`, error instanceof Error ? error.message : error);
    return false;
  }
}
