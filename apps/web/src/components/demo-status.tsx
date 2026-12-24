'use client';

import { useEffect, useState } from 'react';
import type { Demo, DemoCheck, DemoHealth } from '@/lib/demos';
import { ExternalLink, Status } from './ui';

const time = (iso: string): string => new Intl.DateTimeFormat('en-AU', { hour: 'numeric', minute: '2-digit' }).format(new Date(iso));

function Result({ check, pending }: { check: DemoCheck | undefined; pending: boolean }) {
  if (check) return <Status tone={check.up ? 'good' : 'bad'}>{check.up ? 'Online' : 'Offline'}</Status>;
  return <Status tone="idle">{pending ? 'Checking' : 'Unknown'}</Status>;
}

/**
 * Each public demo with whether it is answering and how quickly. The page itself is static, so the check runs once
 * it has loaded, and the result is always from the last minute or so rather than from when the page was built.
 */
export function DemoStatus({ demos }: { demos: Demo[] }) {
  const [health, setHealth] = useState<DemoHealth | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/demos', { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`The demo check answered ${response.status}`);
        return response.json() as Promise<DemoHealth>;
      })
      .then(setHealth)
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, []);

  return (
    <>
      <dl className="border-b border-line">
        {demos.map((demo) => {
          const check = health?.demos.find((d) => d.slug === demo.slug);
          return (
            <div key={demo.slug} className="flex items-baseline justify-between gap-4 border-t border-line py-3.5">
              <dt className="text-[18px]">
                <ExternalLink href={demo.url}>{demo.title}</ExternalLink>
              </dt>
              <dd className="flex shrink-0 items-baseline gap-4 text-[15px] text-ink-2">
                {check?.ms != null ? <span className="fade-in tabular">{check.ms} ms</span> : null}
                {/* As wide as the longest word, so the times line up and nothing moves when the check finishes. */}
                <span className="w-[4.25rem] text-right">
                  <Result check={check} pending={!health && !failed} />
                </span>
              </dd>
            </div>
          );
        })}
      </dl>
      {/* vercel.json runs the check in Sydney. */}
      <p role="status" className="mt-4 text-[15px] text-ink-3">
        {health
          ? `Checked from Sydney at ${time(health.checkedAt)}.`
          : failed
            ? 'The check is not available right now.'
            : 'Checking from Sydney.'}
      </p>
    </>
  );
}
