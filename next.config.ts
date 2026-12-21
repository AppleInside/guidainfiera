import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Il catalogo (src/data/catalogo.json) è grande: va incluso nelle funzioni API che lo usano.
  outputFileTracingIncludes: {
    '/api/**': ['./src/data/catalogo.json'],
  },
  serverExternalPackages: ['pg', 'mqtt'],
  async headers() {
    return [
      { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }, { key: 'Service-Worker-Allowed', value: '/' }] },
    ];
  },
};

export default nextConfig;
