import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { localContent } from '@portfolio/content';
import { checkDemos, publicDemos, type DemoHealth } from '@/lib/demos';

const a = { slug: 'a', title: 'A', url: 'https://a.example.com' };
const b = { slug: 'b', title: 'B', url: 'https://b.example.com' };

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('publicDemos', () => {
  it('lists only projects with a demo address, in site order', () => {
    const expected = localContent.projects.filter((p) => p.demoUrl).map((p) => p.slug);
    expect(publicDemos(localContent.projects).map((d) => d.slug)).toEqual(expected);
    expect(expected.length).toBeGreaterThan(0);
  });
});

describe('checkDemos', () => {
  it('reports each demo on its own, so one being down does not hide the others', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url === a.url ? new Response('ok') : new Response('gone', { status: 503 }))));
    const { demos } = await checkDemos([a, b]);
    expect(demos).toEqual([
      { slug: 'a', up: true, ms: expect.any(Number) },
      { slug: 'b', up: false, ms: null },
    ]);
  });

  it('tries again before calling a demo offline', async () => {
    const fetch = vi.fn().mockRejectedValueOnce(new Error('connection reset')).mockResolvedValueOnce(new Response('ok'));
    vi.stubGlobal('fetch', fetch);
    const { demos } = await checkDemos([a]);
    expect(demos[0]?.up).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});

describe('GET /api/demos', () => {
  it('shares one check for a minute, then checks again', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const fetch = vi.fn(async () => new Response('ok'));
    vi.stubGlobal('fetch', fetch);
    vi.resetModules();
    const { GET } = await import('@/app/api/demos/route');
    const count = publicDemos(localContent.projects).length;

    const first = await GET();
    expect(first.headers.get('Cache-Control')).toBe('public, max-age=0, s-maxage=60');
    expect(((await first.json()) as DemoHealth).demos).toHaveLength(count);
    await GET();
    expect(fetch).toHaveBeenCalledTimes(count);

    vi.setSystemTime(Date.now() + 60_000);
    await GET();
    expect(fetch).toHaveBeenCalledTimes(count * 2);
  });
});
