'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { INTRO_READY_EVENT } from '@/lib/intro';
import { TITLE_HOLD_MS } from './title';

/** The beat between one item and the next as a page rolls in, the same step as the entrance's own stagger. */
const STEP_MS = 80;

/** How long a number waits for its reveal to begin before counting anyway, in case the reveal never reports it. */
const COUNT_FALLBACK_MS = 3000;

declare global {
  interface Window {
    /** Defined by the inline intro script (lib/intro.ts). Restores the kerning between split letters. */
    __kernLetters?: (root: ParentNode) => void;
  }
}

/** The entrance animations: the `rise` items at the top of a page and the letters of its title. */
const ENTRANCE = new Set(['rise', 'title-letter']);

/**
 * Milliseconds from now until a reveal can start without overtaking the page's entrance, the items that settle in
 * one after another at the top of the page. It reads their timings from the running animations, so it follows the
 * stylesheet. A title's letters get a longer beat after them, the same as the items that follow a title.
 */
function entranceWait(): number {
  const now = Number(document.timeline.currentTime ?? 0);
  let last = -Infinity;
  for (const animation of document.getAnimations()) {
    if (!ENTRANCE.has((animation as Partial<CSSAnimation>).animationName ?? '')) continue;
    // An entrance that is off screen, such as when the page opens partway down, is not worth waiting for.
    const target = (animation.effect as KeyframeEffect | null)?.target;
    if (target) {
      const box = target.getBoundingClientRect();
      if (box.bottom < 0 || box.top > window.innerHeight) continue;
    }
    const delay = Number(animation.effect?.getTiming().delay ?? 0);
    const beat = (animation as Partial<CSSAnimation>).animationName === 'title-letter' ? TITLE_HOLD_MS : STEP_MS;
    // No start time means it starts on the next frame, so its remaining wait is its whole delay.
    last = Math.max(last, (animation.startTime == null ? delay : Number(animation.startTime) + delay - now) + beat);
  }
  return Math.max(0, last);
}

const inDocumentOrder = (a: Element, b: Element) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);

/** Runs `start` once the opening animation has been released (see lib/intro.ts), straight away if it already has. */
function whenIntroReady(start: () => void): () => void {
  if (document.documentElement.classList.contains('intro-ready')) {
    start();
    return () => {};
  }
  document.addEventListener(INTRO_READY_EVENT, start, { once: true });
  return () => document.removeEventListener(INTRO_READY_EVENT, start);
}

/**
 * Reveals every [data-reveal] element as it scrolls into view, as one running sequence. Each element takes the next
 * step, 80 ms after the one before, in the order they sit on the page, and the first waits for the entrance at the
 * top of the page to play. So a page rolls in from top to bottom however much of it is on screen, and content
 * scrolled to later carries on the same rhythm. Runs again after each navigation.
 */
export function RevealObserver() {
  const pathname = usePathname();
  useEffect(() => {
    window.__kernLetters?.(document);
    const elements = [...document.querySelectorAll<HTMLElement>('[data-reveal]:not(.is-in)')];
    if (!('IntersectionObserver' in window)) {
      elements.forEach((el) => el.classList.add('is-in'));
      return;
    }
    // The moment, on the document timeline, the next reveal may start.
    let next: number | undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        const now = Number(document.timeline.currentTime ?? performance.now());
        const shown = entries.filter((entry) => entry.isIntersecting).map((entry) => entry.target as HTMLElement);
        if (shown.length === 0) return;
        next ??= now + entranceWait();
        for (const el of shown.sort(inDocumentOrder)) {
          const start = Math.max(now, next);
          el.style.setProperty('--reveal-wait', `${Math.round(start - now)}ms`);
          el.classList.add('is-in');
          observer.unobserve(el);
          next = start + STEP_MS;
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.05 },
    );
    // Held until the entrance is released, so the sequence counts from the moment the page starts moving.
    const stop = whenIntroReady(() => elements.forEach((el) => observer.observe(el)));
    return () => {
      stop();
      observer.disconnect();
    };
  }, [pathname]);
  return null;
}

const NUMBER = /^(\D*?)(\d[\d,]*(?:\.\d+)?)(.*)$/s;

/**
 * Counts a figure such as "2,480+" or "85.4%" up from zero when it first shows. The server renders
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
    const formatter = new Intl.NumberFormat('en-AU', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
      useGrouping: grouped,
    });
    const format = (n: number) => `${prefix}${formatter.format(n)}${suffix}`;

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
    // The number sits inside a reveal, so it counts once that reveal begins to show rather than while it is still
    // waiting its turn in the sequence and invisible.
    const host = el.closest<HTMLElement>('[data-reveal]');
    let fallback = 0;
    let started = false;
    const begin = () => {
      if (started) return;
      started = true;
      clearTimeout(fallback);
      host?.removeEventListener('transitionstart', onShow);
      run();
    };
    const onShow = (event: TransitionEvent) => {
      if (event.target === host) begin();
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        if (!host || (host.classList.contains('is-in') && Number(getComputedStyle(host).opacity) > 0)) return begin();
        host.addEventListener('transitionstart', onShow);
        fallback = window.setTimeout(begin, COUNT_FALLBACK_MS);
      },
      { threshold: 0.6 },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      clearTimeout(fallback);
      host?.removeEventListener('transitionstart', onShow);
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
