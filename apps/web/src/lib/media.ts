import { mediaSources, type MediaItem } from '@portfolio/content';
import { config } from './config';

type Sized = Pick<MediaItem, 'src' | 'width' | 'height'>;

/** Screenshots live in R2 behind the Cloudflare Worker in production, and in /public/media locally. */
export const mediaUrl = (src: string): string => `${config.mediaUrl}/${src.replace(/^\/+/, '')}`;

/** Every saved width of a screenshot, so the browser loads the smallest copy that still looks sharp. */
export const mediaSrcSet = (item: Sized): string =>
  mediaSources(item)
    .map((source) => `${mediaUrl(source.src)} ${source.width}w`)
    .join(', ');

/** The smallest saved copy at least `width` pixels wide, or the full file when none is. */
export function mediaUrlAtLeast(item: Sized, width: number): string {
  const sources = mediaSources(item);
  const source = sources.find((s) => s.width >= width) ?? sources[sources.length - 1]!;
  return mediaUrl(source.src);
}
