'use client';

import { useRef, useState } from 'react';
import { IntentLink } from '@/components/intent-link';
import { cx } from './ui';
import { useCanPreview, WorkPreview } from './work-preview';

export interface WorkItem {
  slug: string;
  title: string;
  tagline: string;
  /** `src` is the copy for browsers that ignore `srcSet`, and the key the slideshow tracks each image by. */
  images: { src: string; srcSet: string }[];
}

/**
 * Numbered rows separated by hairlines. Hovering a row brings it forward and dims the rest. With a mouse on a wide
 * screen, a slideshow of the project's screenshots also plays in the margin beside the list, level with the row.
 */
export function WorkList({ items }: { items: WorkItem[] }) {
  const list = useRef<HTMLOListElement>(null);
  const rows = useRef<(HTMLLIElement | null)[]>([]);
  const [active, setActive] = useState<number | null>(null);
  const canPreview = useCanPreview();

  return (
    <div className="relative">
      <ol ref={list} onPointerLeave={() => setActive(null)} className="border-b border-line">
        {items.map((item, i) => (
          <li
            key={item.slug}
            ref={(el) => {
              rows.current[i] = el;
            }}
            onPointerEnter={() => setActive(i)}
            className={cx('border-t border-line transition-opacity duration-500', active !== null && active !== i && 'opacity-35')}
          >
            {/* The reveal sits on a wrapper whose classes React never rewrites, so hover changes cannot undo it. */}
            <div data-reveal>
              <IntentLink
                href={`/projects/${item.slug}`}
                onFocus={() => setActive(null)}
                className="group grid grid-cols-[2.25rem_minmax(0,1fr)] items-baseline gap-x-3 py-5"
              >
                <span className="tabular text-[14px] text-ink-3">{String(i + 1).padStart(2, '0')}</span>
                <span className="min-w-0 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-1.5">
                  <span className="block text-[19px] leading-snug text-ink">{item.title}</span>
                  <span className="mt-0.5 block text-[16px] leading-snug text-pretty text-ink-2">{item.tagline}</span>
                </span>
              </IntentLink>
            </div>
          </li>
        ))}
      </ol>

      {canPreview ? <WorkPreview items={items} active={active} list={list} rows={rows} /> : null}
    </div>
  );
}
