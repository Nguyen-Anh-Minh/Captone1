/**
 * The browser calls the API on the web's own origin (/api/v1/...), and Next forwards it to Core.
 * One origin: no CORS, and browsers that block other ports (e.g. embedded previews) still work.
 * CORE_INTERNAL_URL is read at build time (Docker: http://core:3001; local `npm run dev`: http://localhost:3001).
 */
const core = process.env.CORE_INTERNAL_URL ?? 'http://localhost:3001';

/** @type {import('next').NextConfig} */
export default {
  output: 'standalone',
  // The app uses plain <img>; switching the optimizer off closes the /_next/image endpoint (several Next 14 advisories).
  images: { unoptimized: true },
  async rewrites() {
    return [{ source: '/api/v1/:path*', destination: `${core}/api/v1/:path*` }];
  },
};
