import type { NextConfig } from 'next';

/**
 * What the browser is told about this site. The admin website signs admins in
 * and manages every member, so it must not be shown inside another site's
 * page (an admin could be tricked into clicking through it), nor be read as
 * something it is not.
 *
 * No script-src policy: Next.js writes inline scripts to start the page, and
 * limiting them needs a per-request nonce. These directives need none.
 */
const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  {
    key: 'Content-Security-Policy',
    value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'",
  },
  { key: 'Referrer-Policy', value: 'no-referrer' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
];

const config: NextConfig = {
  // A self-contained server for the Docker image.
  output: 'standalone',
  reactStrictMode: true,
  // Does not announce which framework (and so which known flaws) it runs.
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default config;
