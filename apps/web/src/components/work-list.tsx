'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { cx } from './ui';
import { useCanPreview, WorkPreview } from './work-preview';

// The pointer has to rest on a row this long before it lights up, so rows the cursor merely passes over while
// scrolling or crossing the page are left alone.
const ENTER_DELAY_MS = 220;
// Shorter when moving from one lit row to the next, so browsing the list still feels responsive.
const SWITCH_DELAY_MS = 120;

export interface WorkItem {
  slug: string;
  title: string;
  tagline: string;
  images: { src: string; alt: string }[];
}

/**
 * Numbered rows separated by hairlines. Hovering a row brings it forward and dims the rest. With a mouse on a wide
 * screen, a slideshow of the project's screenshots also plays in the margin beside the list, level with the row.
 */
export function WorkList({ items }: { items: WorkItem[] }) {
  const list = useRef<HTMLOListElement>(null);
  const rows = useRef<(HTMLLIElement | null)[]>([]);
  const [active, setActive] = useState<number | null>(null);
  const [seen, setSeen] = useState<readonly string[]>([]);
  const canPreview = useCanPreview();
  const timer = useRef<number | undefined>(undefined);

  const cancel = () => window.clearTimeout(timer.current);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const enter = (index: number) => {
    cancel();
    timer.current = window.setTimeout(
      () => {
        setActive(index);
        const slug = items[index]?.slug;
        if (slug) setSeen((previous) => (previous.includes(slug) ? previous : [...previous, slug]));
      },
      active === null ? ENTER_DELAY_MS : SWITCH_DELAY_MS,
    );
  };

  const reset = () => {
    cancel();
    setActive(null);
  };

  return (
    <div className="relative">
      <ol ref={list} onPointerLeave={reset} className="border-b border-line">
        {items.map((item, i) => (
          <li
            key={item.slug}
            ref={(el) => {
              rows.current[i] = el;
            }}
            onPointerEnter={() => enter(i)}
            className={cx('border-t border-line transition-opacity duration-500', active !== null && active !== i && 'opacity-35')}
          >
            {/* The reveal sits on a wrapper whose classes React never rewrites, so hover changes cannot undo it. */}
            <div data-reveal>
              <Link
                href={`/projects/${item.slug}`}
                onFocus={reset}
                className="grid grid-cols-[2.25rem_minmax(0,1fr)] items-baseline gap-x-3 py-5"
              >
                <span className="tabular text-[14px] text-ink-3">{String(i + 1).padStart(2, '0')}</span>
                <span
                  className={cx(
                    'min-w-0 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]',
                    active === i && 'translate-x-1.5',
                  )}
                >
                  <span className="block text-[19px] leading-snug text-ink">{item.title}</span>
                  <span className="mt-0.5 block text-[16px] leading-snug text-pretty text-ink-2">{item.tagline}</span>
                </span>
              </Link>
            </div>
          </li>
        ))}
      </ol>

      {canPreview ? <WorkPreview items={items} active={active} seen={seen} list={list} rows={rows} /> : null}
    </div>
  );
}
