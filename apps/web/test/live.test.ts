import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { localContent } from '@portfolio/content';
import { isLive } from '@/lib/live';

const URL = 'https://a.example.com';

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('isLive', () => {
  it('is true only when the site answers with a page', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('ok')));
    expect(await isLive(URL)).toBe(true);
    vi.stubGlobal('fetch', vi.fn(async () => new Response('gone', { status: 503 })));
    expect(await isLive(URL)).toBe(false);
  });

  it('tries again before calling a site offline', async () => {
    const fetch = vi.fn().mockRejectedValueOnce(new Error('connection reset')).mockResolvedValueOnce(new Response('ok'));
    vi.stubGlobal('fetch', fetch);
    expect(await isLive(URL)).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});

describe('GET /api/live/[slug]', () => {
  const load = async () => {
    vi.resetModules();
    const { GET } = await import('@/app/api/live/[slug]/route');
    return (slug: string) => GET(new Request(`https://example.com/api/live/${slug}`), { params: Promise.resolve({ slug }) });
  };
  const slugWith = (demo: boolean) => localContent.projects.find((p) => Boolean(p.demoUrl) === demo)!.slug;

  it('shares one check for a minute, then checks again', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const fetch = vi.fn(async () => new Response('ok'));
    vi.stubGlobal('fetch', fetch);
    const get = await load();

    const first = await get(slugWith(true));
    expect(first.headers.get('Cache-Control')).toBe('public, max-age=0, s-maxage=60');
    expect(await first.json()).toEqual({ live: true });
    await get(slugWith(true));
    expect(fetch).toHaveBeenCalledTimes(1);

    vi.setSystemTime(Date.now() + 60_000);
    await get(slugWith(true));
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('visits nothing for an unknown project or one with no public site', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const get = await load();
    expect((await get('not-a-project')).status).toBe(404);
    expect((await get(slugWith(false))).status).toBe(404);
    expect(fetch).not.toHaveBeenCalled();
  });
});
