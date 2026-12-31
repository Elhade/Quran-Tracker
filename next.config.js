/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  trailingSlash: true,
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: { unoptimized: true },
  env: { NEXT_PUBLIC_APP_VERSION: require('./package.json').version },
};

module.exports = nextConfig;
