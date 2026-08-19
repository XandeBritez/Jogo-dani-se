import path from 'node:path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  turbopack: {
    // O monorepo é a raiz real: as dependências vivem no node_modules de cima.
    root: path.join(__dirname, '..', '..'),
  },
};

export default nextConfig;
