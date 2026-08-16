/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_BROWSER_SERVER: process.env.NEXT_PUBLIC_BROWSER_SERVER || 'http://localhost:3001',
  },
};

module.exports = nextConfig;