#!/usr/bin/env node
// Submits every URL in the live sitemap to IndexNow. Run after a production deploy:
//   node scripts/submit-indexnow.mjs https://vahidteunisse.com
// The GitHub workflow .github/workflows/indexnow.yml runs this when Vercel reports a production deploy.
// It has no dependencies, so the workflow does not need npm ci.

import { readFileSync } from 'node:fs';

const siteUrl = (process.argv[2] ?? process.env.SITE_URL ?? '').trim().replace(/\/+$/, '');
if (!/^https:\/\/[^/]+$/.test(siteUrl)) {
  console.error('Usage: node scripts/submit-indexnow.mjs https://example.com');
  process.exit(1);
}

// One source of truth for the key: the constant the site uses.
const source = readFileSync(new URL('../apps/web/src/lib/indexnow.ts', import.meta.url), 'utf8');
const key = source.match(/INDEXNOW_KEY = '([0-9a-f]{32})'/)?.[1];
if (!key) throw new Error('INDEXNOW_KEY not found in apps/web/src/lib/indexnow.ts');

const get = async (path) => {
  const response = await fetch(`${siteUrl}${path}`, { signal: AbortSignal.timeout(15_000), headers: { 'Cache-Control': 'no-cache' } });
  if (!response.ok) throw new Error(`GET ${path} answered ${response.status}`);
  return response.text();
};

// Search engines check this file before accepting the URLs, so make sure the deploy is serving it.
const served = (await get(`/${key}.txt`)).trim();
if (served !== key) throw new Error(`/${key}.txt does not contain the key yet; is the deploy live?`);

const host = new URL(siteUrl).host;
const urlList = [...(await get('/sitemap.xml')).matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)]
  .map((match) => match[1].replaceAll('&amp;', '&'))
  .filter((url) => new URL(url).host === host);
if (urlList.length === 0) throw new Error('The sitemap lists no URLs on this host');

const response = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host, key, keyLocation: `${siteUrl}/${key}.txt`, urlList: urlList.slice(0, 10_000) }),
  signal: AbortSignal.timeout(15_000),
});
console.log(`IndexNow answered ${response.status} for ${urlList.length} URLs`);
// 200 accepted, 202 accepted while the key is verified. Anything else is worth a red X.
if (response.status !== 200 && response.status !== 202) {
  console.error(await response.text());
  process.exit(1);
}
