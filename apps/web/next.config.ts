import type { NextConfig } from 'next';

/** The origin of a configured URL, or nothing when it is unset or not an absolute URL. */
const originOf = (value: string | undefined): string[] => {
  try {
    return value?.trim() ? [new URL(value.trim()).origin] : [];
  } catch {
    return [];
  }
};

const TURNSTILE = 'https://challenges.cloudflare.com';
const unique = (values: string[]) => [...new Set(values)].join(' ');

/**
 * Which other addresses the browser may load from or talk to: the Worker (chat, visit pass, screenshots), the
 * contact function, Supabase (the latency test) and Turnstile. They come from the same NEXT_PUBLIC_ variables the
 * site uses, so a new address only needs the variable set. Inline scripts stay allowed because the theme and intro
 * scripts and Next.js itself use them, and nonces would stop pages from being statically generated.
 */
const connectOrigins = [
  ...originOf(process.env.NEXT_PUBLIC_EDGE_URL),
  ...originOf(process.env.NEXT_PUBLIC_CONTACT_URL),
  ...originOf(process.env.NEXT_PUBLIC_SUPABASE_URL),
];
const mediaOrigins = [...originOf(process.env.NEXT_PUBLIC_MEDIA_URL), ...originOf(process.env.NEXT_PUBLIC_EDGE_URL)];
const isDev = process.env.NODE_ENV === 'development';

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src ${unique(["'self'", "'unsafe-inline'", ...(isDev ? ["'unsafe-eval'"] : []), TURNSTILE])}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src ${unique(["'self'", 'data:', 'blob:', ...mediaOrigins])}`,
  `media-src ${unique(["'self'", ...mediaOrigins])}`,
  "font-src 'self' data:",
  `connect-src ${unique(["'self'", ...connectOrigins, TURNSTILE, ...(isDev ? ['ws:'] : [])])}`,
  `frame-src ${TURNSTILE}`,
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ['upgrade-insecure-requests']),
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: contentSecurityPolicy },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

const config: NextConfig = {
  // The shared content package is TypeScript source, so Next compiles it with the app.
  transpilePackages: ['@portfolio/content'],
  poweredByHeader: false,
  async redirects() {
    return [
      // The old Skills page now lives on the home page.
      { source: '/skills', destination: '/#about', permanent: true },
      // The case studies page was removed. Each project it covered has its own page under Work.
      { source: '/case-studies', destination: '/projects', permanent: true },
    ];
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default config;
