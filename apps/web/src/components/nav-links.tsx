'use client';

import { usePathname } from 'next/navigation';
import { IntentLink } from '@/components/intent-link';
import { cx } from './ui';

const links = [
  { href: '/projects', label: 'Work' },
  { href: '/case-studies', label: 'Case studies' },
  { href: '/contact', label: 'Contact' },
];

export function NavLinks({ github }: { github: string | null }) {
  const pathname = usePathname();
  // Slightly smaller and closer on phones, where the links only just fit on one line.
  const item = 'link-sweep text-[15px] whitespace-nowrap transition-colors min-[24rem]:text-[16px]';
  return (
    <ul className="flex items-baseline gap-3 min-[24rem]:gap-4 sm:gap-7">
      {links.map((link) => {
        const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
        return (
          <li key={link.href}>
            <IntentLink href={link.href} aria-current={active ? 'page' : undefined} className={cx(item, active ? 'text-ink' : 'text-ink-2 hover:text-ink')}>
              {link.label}
            </IntentLink>
          </li>
        );
      })}
      {/* The narrowest phones have no room for it. The home page links to GitHub as well. */}
      {github ? (
        <li className="max-[22.5rem]:hidden">
          <a href={github} target="_blank" rel="noopener noreferrer" className={cx(item, 'text-ink-2 hover:text-ink')}>
            GitHub
          </a>
        </li>
      ) : null}
    </ul>
  );
}

export function HomeLink() {
  const active = usePathname() === '/';
  return (
    <IntentLink
      href="/"
      aria-current={active ? 'page' : undefined}
      className="link-sweep text-[17px] tracking-[-0.01em] text-ink transition-colors"
    >
      Home
    </IntentLink>
  );
}
