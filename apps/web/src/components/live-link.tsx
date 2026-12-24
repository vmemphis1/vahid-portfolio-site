'use client';

import { useEffect, useState } from 'react';
import type { LiveCheck } from '@/lib/live';
import { cx, ExternalLink } from './ui';

/**
 * The link to a project's public site, which says whether the site is up. The page itself is static, so the check
 * runs once it has loaded. Until it answers, or if it cannot, the link says "Visit" rather than claim either way.
 */
export function LiveLink({ slug, href }: { slug: string; href: string }) {
  const [live, setLive] = useState<boolean | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/live/${slug}`, { signal: controller.signal })
      .then((response) => (response.ok ? (response.json() as Promise<LiveCheck>) : null))
      .then((check) => setLive(check?.live ?? null))
      .catch(() => {});
    return () => controller.abort();
  }, [slug]);

  return (
    <ExternalLink href={href} className="text-ink">
      {live === null ? (
        'Visit'
      ) : (
        <span className="fade-in inline-flex items-center gap-1.5">
          <span aria-hidden className={cx('size-1.5 rounded-full', live ? 'bg-good' : 'bg-critical')} />
          {live ? 'Live' : 'Offline'}
        </span>
      )}
    </ExternalLink>
  );
}
