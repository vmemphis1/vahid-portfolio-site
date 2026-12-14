import type { CSSProperties, ReactNode } from 'react';
import { ArrowUpRight } from './icons';

export const cx = (...classes: (string | false | null | undefined)[]): string => classes.filter(Boolean).join(' ');

/** The reading column. `wide` is for diagrams and tables. */
export function Container({ className, wide = false, children }: { className?: string; wide?: boolean; children: ReactNode }) {
  return <div className={cx('mx-auto w-full px-6 sm:px-8', wide ? 'max-w-4xl' : 'max-w-[44rem]', className)}>{children}</div>;
}

/** Sets the position of an entrance item in its page's sequence. Each position is one 80 ms step later. */
export const stagger = (i: number): CSSProperties => ({ '--i': i }) as CSSProperties;

/** Starts an entrance item at an exact moment, in milliseconds, instead of at a position in the sequence. */
export const delay = (ms: number): CSSProperties => ({ '--delay': `${Math.round(ms)}ms` }) as CSSProperties;

/** The page heading, first in its page's entrance unless `index` puts it later. */
export function PageTitle({ children, className, index }: { children: ReactNode; className?: string; index?: number }) {
  return (
    <h1
      className={cx('rise text-[2.6rem] leading-[1.08] font-normal tracking-[-0.02em] text-balance sm:text-[3.4rem]', className)}
      style={index ? stagger(index) : undefined}
    >
      {children}
    </h1>
  );
}

export function Section({
  id,
  title,
  children,
  className,
}: {
  id?: string;
  title: string;
  children: ReactNode;
  className?: string;
}) {
  const headingId = id ? `${id}-heading` : undefined;
  return (
    <section id={id} aria-labelledby={headingId} data-reveal className={cx('scroll-mt-16 pt-20', className)}>
      <h2 id={headingId} className="mb-6 text-[13px] tracking-[0.14em] text-ink-3 uppercase">
        {title}
      </h2>
      {children}
    </section>
  );
}

export function Tag({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cx('inline-flex items-center rounded-full border border-line px-2.5 py-0.5 font-sans text-[12px] leading-5 text-ink-2', className)}>
      {children}
    </span>
  );
}

export function ExternalLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cx('group inline-flex items-center gap-1 link-under', className)}>
      {children}
      <ArrowUpRight size={13} className="shrink-0 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
    </a>
  );
}
