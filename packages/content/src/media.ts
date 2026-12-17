import type { MediaItem } from './types';

/** Screenshots are saved no wider than this: twice the widest place the site shows them. */
export const MEDIA_MAX_WIDTH = 2560;

/**
 * Smaller copies saved next to each screenshot. A phone or the hover preview loads the 800 pixel copy, a project
 * page on a sharp laptop screen loads the 1400 pixel copy, and only the enlarged view loads the full file.
 */
export const MEDIA_VARIANT_WIDTHS = [800, 1400] as const;

/** "kindred/discover.webp" at 800 pixels is "kindred/discover-800w.webp". */
export const variantSrc = (src: string, width: number): string => src.replace(/\.webp$/, `-${width}w.webp`);

/** A file name that the variant naming would produce, so a variant is never mistaken for a screenshot. */
export const isVariantSrc = (src: string): boolean => /-\d+w\.webp$/.test(src);

export interface MediaSource {
  src: string;
  width: number;
  height: number;
}

/** Every copy of a screenshot, narrowest first, ending with the full-size file. */
export function mediaSources(item: Pick<MediaItem, 'src' | 'width' | 'height'>): MediaSource[] {
  const smaller = MEDIA_VARIANT_WIDTHS.filter((width) => width < item.width).map((width) => ({
    src: variantSrc(item.src, width),
    width,
    height: Math.round((item.height * width) / item.width),
  }));
  return [...smaller, { src: item.src, width: item.width, height: item.height }];
}
