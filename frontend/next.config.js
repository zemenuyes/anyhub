/** @type {import('next').NextConfig} */
//
// Environment variables:
//   BACKEND_URL                  Server-side origin that /api/* and /uploads/* are
//                                proxied to. Production: the public API HTTPS origin
//                                (e.g. https://huntiq-api.onrender.com). Defaults to
//                                the local dev API only when NODE_ENV !== 'production'.
//   NEXT_PUBLIC_BACKEND_HOST     Hostname (no scheme) used for next/image remote
//                                patterns and for client-side absolute URLs.
//   NEXT_PUBLIC_DEV_LAN_HOSTS    Optional comma-separated LAN hosts (e.g.
//                                "192.168.1.20") allowed to reach the dev server.
//
// On Vercel the platform routing (vercel.json) handles /api and is not proxied by
// next.config.js, so rewrites are skipped when VERCEL is set.

const isProduction = process.env.NODE_ENV === 'production';

const backendURL = (
  process.env.BACKEND_URL ||
  process.env.INTERNAL_API_URL ||
  (isProduction ? '' : 'http://localhost:8080')
).replace(/\/$/, '');

const backendHost = process.env.NEXT_PUBLIC_BACKEND_HOST || '';

function hostnameOf(value) {
  try {
    return new URL(value).hostname;
  } catch {
    return '';
  }
}

const backendURLHost = hostnameOf(backendURL);

const remotePatterns = [
  { protocol: 'https', hostname: 'images.unsplash.com' },
  { protocol: 'https', hostname: 'plus.unsplash.com' },
  { protocol: 'https', hostname: '**.unsplash.com' },
];

const uploadHosts = new Set();
if (backendHost) uploadHosts.add(backendHost);
if (backendURLHost) uploadHosts.add(backendURLHost);

for (const host of uploadHosts) {
  remotePatterns.push({ protocol: 'https', hostname: host, pathname: '/uploads/**' });
}

// Local development / LAN testing origins are only allowed outside production.
const devOrigins = new Set(['localhost', 'localhost:3000', '127.0.0.1', '127.0.0.1:3000', '*.local']);
if (!isProduction) {
  for (const host of ['localhost', '127.0.0.1']) {
    remotePatterns.push({ protocol: 'http', hostname: host, port: '8080', pathname: '/uploads/**' });
    remotePatterns.push({ protocol: 'http', hostname: host, port: '3000', pathname: '/uploads/**' });
  }
  for (const raw of (process.env.NEXT_PUBLIC_DEV_LAN_HOSTS || '').split(',')) {
    const host = raw.trim();
    if (!host) continue;
    devOrigins.add(host);
    devOrigins.add(`${host}:3000`);
    remotePatterns.push({ protocol: 'http', hostname: host, port: '8080', pathname: '/uploads/**' });
    remotePatterns.push({ protocol: 'http', hostname: host, port: '3000', pathname: '/uploads/**' });
  }
}

const nextConfig = {
  allowedDevOrigins: Array.from(devOrigins),
  async rewrites() {
    // On Vercel, vercel.json owns routing; standalone node/docker servers proxy to the API.
    if (process.env.VERCEL) return [];
    if (!backendURL) return [];
    return [
      { source: '/api/:path*', destination: `${backendURL}/api/:path*` },
      { source: '/uploads/:path*', destination: `${backendURL}/uploads/:path*` },
    ];
  },
  images: {
    dangerouslyAllowLocalIP: !isProduction,
    remotePatterns,
  },
};

module.exports = nextConfig;
