import type { NextConfig } from 'next';

// NEXT_BASE_PATH lets the same code run as the preview build under /preview
// next to the live site; unset, the site is served from the root as before.
const basePath = process.env.NEXT_BASE_PATH || '';

const nextConfig: NextConfig = {
  basePath,
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
  // Two root layouts (Ukrainian at /, Russian at /ru) need a global 404 page.
  experimental: { globalNotFound: true },
};

export default nextConfig;
