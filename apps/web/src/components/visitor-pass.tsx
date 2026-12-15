'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { config, passEnabled } from '@/lib/config';
import { cx } from './ui';

/**
 * One Turnstile check per visit. It runs in the background a few seconds after the first page loads, or in browsers
 * where that would stall the page, when the chat or contact form first needs it. It is usually invisible. The Worker
 * swaps the token for a signed pass that lasts 12 hours, and both the chat and the contact form send that pass
 * instead of running checks of their own. Pages are never gated, so search engines and AI
 * agents that open a link can read everything.
 */

interface TurnstileApi {
  render: (element: HTMLElement, options: Record<string, unknown>) => string;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const STORAGE_KEY = 'visit-pass';
/** A pass this close to expiry is replaced rather than used. */
const MARGIN_MS = 5 * 60_000;
/** How long after the page loads the entry check starts, which leaves the opening animation to play undisturbed. */
const SETTLE_MS = 3000;

interface StoredPass {
  pass: string;
  expiresAt: number;
}

/**
 * Whether the browser runs a cross-origin frame, such as Turnstile's, in a process of its own. Desktop Chrome, Edge
 * and Firefox do. Safari, every browser on iOS and most on Android run it on the page's own main thread, where the
 * challenge's scripts stall scrolling, hovering and animation for a second or more.
 */
function framesRunApart(): boolean {
  const agent = navigator.userAgent;
  return !/Android|iPhone|iPad|iPod|Mobile/.test(agent) && /(Chrome|Firefox)\//.test(agent);
}

function readStored(): StoredPass | null {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<StoredPass> | null;
    if (value && typeof value.pass === 'string' && typeof value.expiresAt === 'number' && value.expiresAt * 1000 - Date.now() > MARGIN_MS) {
      return { pass: value.pass, expiresAt: value.expiresAt };
    }
  } catch {
    // Storage can be blocked. A fresh check still works for this page view.
  }
  return null;
}

function loadScript(): Promise<TurnstileApi> {
  return new Promise((resolve, reject) => {
    if (window.turnstile) return resolve(window.turnstile);
    let script = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT_SRC}"]`);
    if (!script) {
      script = document.createElement('script');
      script.src = SCRIPT_SRC;
      script.async = true;
      document.head.appendChild(script);
    }
    script.addEventListener('load', () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('Turnstile did not load'))));
    script.addEventListener('error', () => reject(new Error('Turnstile did not load')));
  });
}

interface VisitorPassValue {
  /** Resolves to a valid pass, running the check if needed. Null when checks are off or failed. */
  ensure: () => Promise<string | null>;
  /** Forgets a pass the server refused, so the next ensure() runs a fresh check. */
  invalidate: () => void;
}

const VisitorPassContext = createContext<VisitorPassValue>({ ensure: async () => null, invalidate: () => {} });

export const useVisitorPass = () => useContext(VisitorPassContext);

export function VisitorPassProvider({ children }: { children: ReactNode }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const memory = useRef<StoredPass | null>(null);
  const inflight = useRef<Promise<string | null> | null>(null);
  const [interactive, setInteractive] = useState(false);

  const runCheck = useCallback(async (): Promise<string | null> => {
    const api = await loadScript();
    const box = boxRef.current;
    if (!box) return null;
    const token = await new Promise<string>((resolve, reject) => {
      const id = api.render(box, {
        sitekey: config.turnstileSiteKey,
        action: 'visit',
        appearance: 'interaction-only',
        theme: document.documentElement.classList.contains('dark') ? 'dark' : 'light',
        callback: (value: string) => {
          setInteractive(false);
          resolve(value);
          setTimeout(() => api.remove(id), 0);
        },
        'error-callback': () => {
          setInteractive(false);
          reject(new Error('Turnstile check failed'));
          setTimeout(() => api.remove(id), 0);
        },
        'before-interactive-callback': () => setInteractive(true),
        'after-interactive-callback': () => setInteractive(false),
      });
    });
    const response = await fetch(`${config.edgeUrl}/pass`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return null;
    const issued = (await response.json()) as StoredPass;
    memory.current = issued;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(issued));
    } catch {
      // Kept in memory for this page view instead.
    }
    return issued.pass;
  }, []);

  const ensure = useCallback(async () => {
    if (!passEnabled) return null;
    const known = memory.current && memory.current.expiresAt * 1000 - Date.now() > MARGIN_MS ? memory.current : readStored();
    if (known) return known.pass;
    inflight.current ??= runCheck()
      .catch(() => null)
      .finally(() => {
        inflight.current = null;
      });
    return inflight.current;
  }, [runCheck]);

  const invalidate = useCallback(() => {
    memory.current = null;
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Nothing stored.
    }
  }, []);

  // The one check on entry. It waits until the page has loaded and the opening animation has played, because the
  // Turnstile script and its challenge would otherwise compete with the animation for the main thread. The chat and
  // contact form still run it straight away if a visitor uses them first. Where the check would share the page's main
  // thread, it waits for them to ask for it instead, so it never stutters the page while someone reads or scrolls.
  useEffect(() => {
    if (!passEnabled || readStored() || !framesRunApart()) return;
    const start = () => void ensure();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let idle: number | undefined;
    const schedule = () => {
      timer = setTimeout(() => {
        if ('requestIdleCallback' in window) idle = window.requestIdleCallback(start, { timeout: 2000 });
        else start();
      }, SETTLE_MS);
    };
    if (document.readyState === 'complete') schedule();
    else window.addEventListener('load', schedule, { once: true });
    return () => {
      window.removeEventListener('load', schedule);
      clearTimeout(timer);
      if (idle !== undefined) window.cancelIdleCallback(idle);
    };
  }, [ensure]);

  const value = useMemo(() => ({ ensure, invalidate }), [ensure, invalidate]);

  return (
    <VisitorPassContext.Provider value={value}>
      {children}
      {passEnabled ? (
        <div
          className={cx(
            'fixed bottom-5 left-5 z-[60] rounded-lg border border-line bg-page p-2 shadow-xl transition-all duration-500',
            interactive ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-3 opacity-0',
          )}
          aria-hidden={!interactive}
        >
          <div ref={boxRef} />
        </div>
      ) : null}
    </VisitorPassContext.Provider>
  );
}
