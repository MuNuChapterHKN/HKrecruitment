import { execSync } from 'node:child_process';
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin();

function resolveCommitHash() {
  const providedHash =
    process.env.NEXT_PUBLIC_COMMIT_SHA ?? process.env.GITHUB_SHA;
  if (providedHash) return providedHash;

  try {
    return execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim();
  } catch {
    return 'unknown';
  }
}

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_COMMIT_SHA: resolveCommitHash(),
  },
  basePath: '/recruitment',
  output: 'standalone',
  devIndicators: false,
  experimental: {
    authInterrupts: true,
  },
  async redirects() {
    return [
      {
        source: '/',
        destination: '/recruitment/dashboard',
        basePath: false,
        permanent: false,
      },
      {
        source: '/',
        destination: '/dashboard',
        permanent: false,
      },
    ];
  },
  logging: {
    fetches: {
      fullUrl: true,
    },
  },
};

export default withNextIntl(nextConfig);
