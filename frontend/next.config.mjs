/**
 * The browser calls the API on the web's own origin (/api/v1/...), and Next forwards it to Core.
 * One origin: no CORS, and browsers that block other ports (e.g. embedded previews) still work.
 * CORE_INTERNAL_URL is read at build time (Docker: http://core:3001; local `npm run dev`: http://localhost:3001).
 */
const core = process.env.CORE_INTERNAL_URL ?? 'http://localhost:3001';

/** @type {import('next').NextConfig} */
export default {
  output: 'standalone',
  async rewrites() {
    return [{ source: '/api/v1/:path*', destination: `${core}/api/v1/:path*` }];
  },
};
