import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { INDEXNOW_KEY, indexNowEnabled, submitToIndexNow } from '@/lib/indexnow';

const publicDir = fileURLToPath(new URL('../public/', import.meta.url));

describe('IndexNow key', () => {
  it('is served from a public file named after it', () => {
    const file = `${publicDir}${INDEXNOW_KEY}.txt`;
    expect(existsSync(file)).toBe(true);
    expect(readFileSync(file, 'utf8').trim()).toBe(INDEXNOW_KEY);
  });

  it('has no stale key files left behind after a rotation', () => {
    const keyFiles = readdirSync(publicDir).filter((name) => /^[0-9a-f]{32}\.txt$/.test(name));
    expect(keyFiles).toEqual([`${INDEXNOW_KEY}.txt`]);
  });

  it('is one the deploy script can read', () => {
    const script = readFileSync(fileURLToPath(new URL('../../../scripts/submit-indexnow.mjs', import.meta.url)), 'utf8');
    expect(script).toContain("INDEXNOW_KEY = '([0-9a-f]{32})'");
  });
});

describe('indexNowEnabled', () => {
  it('only submits from the production site on a real domain', () => {
    expect(indexNowEnabled('https://vahidteunisse.com', 'production')).toBe(true);
    expect(indexNowEnabled('https://vahidteunisse.com', 'preview')).toBe(false);
    expect(indexNowEnabled('https://vahidteunisse.com', undefined)).toBe(false);
    expect(indexNowEnabled('http://localhost:3000', 'production')).toBe(false);
    expect(indexNowEnabled('https://portfolio-site.vercel.app', 'production')).toBe(false);
    expect(indexNowEnabled('http://vahidteunisse.com', 'production')).toBe(false);
  });
});

describe('submitToIndexNow', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('posts the site’s own URLs once each, with the key and its location', async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 202 }));
    vi.stubGlobal('fetch', fetchMock);
    const status = await submitToIndexNow(
      ['https://vahidteunisse.com/', 'https://vahidteunisse.com/', 'https://evil.example/x', 'not a url', 'https://vahidteunisse.com/projects'],
      'https://vahidteunisse.com',
    );
    expect(status).toBe(202);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.indexnow.org/indexnow');
    expect(JSON.parse(init.body as string)).toEqual({
      host: 'vahidteunisse.com',
      key: INDEXNOW_KEY,
      keyLocation: `https://vahidteunisse.com/${INDEXNOW_KEY}.txt`,
      urlList: ['https://vahidteunisse.com/', 'https://vahidteunisse.com/projects'],
    });
  });

  it('sends nothing without URLs and never throws on a network failure', async () => {
    const fetchMock = vi.fn(async () => {
      throw new Error('offline');
    });
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await submitToIndexNow([], 'https://vahidteunisse.com')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await submitToIndexNow(['https://vahidteunisse.com/'], 'https://vahidteunisse.com')).toBeNull();
  });
});
