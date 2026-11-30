import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Cada archivo vive en /@usuario (una carpeta "@..." en app/ sería un slot paralelo, por eso se reescribe)
  async rewrites() {
    return [{ source: '/@:usuario', destination: '/u/:usuario' }];
  },
};

export default nextConfig;
