'use client';

import Link from 'next/link';
import { useState, type ComponentProps } from 'react';

/** Start Next's normal prefetch when a visitor shows interest, so scrolling past a list won't fetch every page. */
export function IntentLink({ onFocus, ...props }: Omit<ComponentProps<typeof Link>, 'prefetch' | 'onMouseEnter'>) {
  const [interested, setInterested] = useState(false);
  return (
    <Link
      {...props}
      prefetch={interested ? null : false}
      onMouseEnter={() => setInterested(true)}
      onFocus={(event) => {
        setInterested(true);
        onFocus?.(event);
      }}
    />
  );
}
