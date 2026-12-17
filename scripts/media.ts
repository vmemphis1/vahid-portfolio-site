/**
 * Prepares project screenshots in apps/web/public/media. Every screenshot is a WebP file no wider than
 * MEDIA_MAX_WIDTH, with smaller copies beside it at each of MEDIA_VARIANT_WIDTHS, so each page loads only the
 * width it shows. Sharp does the work on this machine, so no paid image service is involved.
 *
 *   npm run media                                   make any missing or out-of-date smaller copies
 *   npm run media -- add shot.png kindred/discover.webp   convert a capture into a screenshot, then make its copies
 *
 * A screenshot that changes needs a new file name, because the Cloudflare Worker keeps each file it serves.
 */
import { existsSync, mkdirSync, readdirSync, statSync, unlinkSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { MEDIA_MAX_WIDTH, MEDIA_VARIANT_WIDTHS, isVariantSrc, variantSrc } from '@portfolio/content';

export const mediaRoot = fileURLToPath(new URL('../apps/web/public/media/', import.meta.url));

const WEBP = { quality: 82, effort: 6, smartSubsample: true } as const;

/** Every screenshot under the media folder, as paths relative to it. */
export function listScreenshots(root = mediaRoot): string[] {
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const path = join(dir, entry.name);
      return entry.isDirectory() ? walk(path) : [relative(root, path).split('\\').join('/')];
    });
  return walk(root).filter((src) => src.endsWith('.webp') && !isVariantSrc(src)).sort();
}

/** Writes the smaller copies of one screenshot that are missing or older than it. Returns the ones written. */
async function writeVariants(src: string, root: string): Promise<string[]> {
  const path = join(root, src);
  const { width = 0 } = await sharp(path).metadata();
  const written: string[] = [];
  for (const target of MEDIA_VARIANT_WIDTHS.filter((w) => w < width)) {
    const out = join(root, variantSrc(src, target));
    if (existsSync(out) && statSync(out).mtimeMs >= statSync(path).mtimeMs) continue;
    await sharp(path).resize({ width: target }).webp(WEBP).toFile(out);
    written.push(variantSrc(src, target));
  }
  return written;
}

/** Removes smaller copies whose screenshot is gone, or that are no longer a listed width. */
function removeStrayVariants(root: string): string[] {
  const screenshots = new Set(listScreenshots(root));
  const expected = new Set([...screenshots].flatMap((src) => MEDIA_VARIANT_WIDTHS.map((w) => variantSrc(src, w))));
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory() ? walk(join(dir, entry.name)) : [relative(root, join(dir, entry.name)).split('\\').join('/')],
    );
  const stray = walk(root).filter((src) => isVariantSrc(src) && !expected.has(src));
  for (const src of stray) unlinkSync(join(root, src));
  return stray;
}

/** Converts any capture into a screenshot at `dest`, scaled down to MEDIA_MAX_WIDTH when wider. */
async function addScreenshot(source: string, dest: string, root: string): Promise<void> {
  if (!dest.endsWith('.webp') || isVariantSrc(dest) || dest.startsWith('/') || dest.includes('..')) {
    throw new Error(`"${dest}" should be a path like kindred/discover.webp`);
  }
  const out = join(root, dest);
  mkdirSync(dirname(out), { recursive: true });
  await sharp(source).resize({ width: MEDIA_MAX_WIDTH, withoutEnlargement: true }).webp(WEBP).toFile(out);
  const { width, height } = await sharp(out).metadata();
  console.log(`${dest}: width ${width}, height ${height}`);
}

async function main(args: string[]): Promise<void> {
  const root = mediaRoot;
  if (args[0] === 'add') {
    const [, source, dest] = args;
    if (!source || !dest) throw new Error('Usage: npm run media -- add <image file> <project>/<name>.webp');
    await addScreenshot(source, dest, root);
  } else if (args.length > 0) {
    throw new Error(`Unknown command "${args.join(' ')}"`);
  }
  let written = 0;
  for (const src of listScreenshots(root)) written += (await writeVariants(src, root)).length;
  const removed = removeStrayVariants(root);
  console.log(`Smaller copies written: ${written}. Stray copies removed: ${removed.length}.`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main(process.argv.slice(2)).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
