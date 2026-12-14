'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

/** The beat between the entrance's last item and the first reveal, matching the entrance's own stagger step. */
const REVEAL_FOLLOW_MS = 80;

/**
 * Milliseconds from now until a reveal can start without overtaking the page's entrance, the `rise` items that
 * settle in one after another. It reads their timings from the running animations, so it follows the stylesheet.
 */
function entranceWait(): number {
  const now = Number(document.timeline.currentTime ?? 0);
  let last = -Infinity;
  for (const animation of document.getAnimations()) {
    if ((animation as Partial<CSSAnimation>).animationName !== 'rise') continue;
    const delay = Number(animation.effect?.getTiming().delay ?? 0);
    // No start time means it has not begun: it is held for the font or starts on the next frame. A reveal is held
    // for the same moment, so its remaining wait is the item's whole delay.
    last = Math.max(last, animation.startTime == null ? delay : Number(animation.startTime) + delay - now);
  }
  return Math.max(0, last + REVEAL_FOLLOW_MS);
}

/**
 * Marks every [data-reveal] element as it scrolls into view. Runs again after each navigation. A reveal that is on
 * screen while the entrance is still playing waits for it to finish, so content lower down never appears first.
 */
export function RevealObserver() {
  const pathname = usePathname();
  useEffect(() => {
    const elements = [...document.querySelectorAll<HTMLElement>('[data-reveal]:not(.is-in)')];
    if (!('IntersectionObserver' in window)) {
      elements.forEach((el) => el.classList.add('is-in'));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        let wait: number | undefined;
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target as HTMLElement;
          wait ??= entranceWait();
          el.style.setProperty('--reveal-wait', `${Math.round(wait)}ms`);
          el.classList.add('is-in');
          observer.unobserve(el);
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.05 },
    );
    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [pathname]);
  return null;
}

const NUMBER = /^(\D*?)(\d[\d,]*(?:\.\d+)?)(.*)$/s;

/**
 * Counts a figure such as "2,480+" or "85.4%" up from zero when it first scrolls into view. The server renders
 * the final value, so readers without scripts, and AI agents, always see the real number.
 */
export function CountUp({ value, className }: { value: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const match = value.match(NUMBER);
    const el = ref.current;
    if (!match || !el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const [, prefix = '', digits = '', suffix = ''] = match;
    const target = Number(digits.replace(/,/g, ''));
    if (!Number.isFinite(target) || target === 0) return;
    const decimals = digits.includes('.') ? digits.split('.')[1]!.length : 0;
    const grouped = digits.includes(',');
    const format = (n: number) =>
      `${prefix}${n.toLocaleString('en-AU', { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: grouped })}${suffix}`;

    let frame = 0;
    const run = () => {
      const start = performance.now();
      const duration = 1400;
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 4);
        setDisplay(format(target * eased));
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    };

    setDisplay(format(0));
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        run();
      },
      { threshold: 0.6 },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value]);

  return (
    <span ref={ref} className={className}>
      <span className="sr-only">{value}</span>
      <span aria-hidden>{display}</span>
    </span>
  );
}
