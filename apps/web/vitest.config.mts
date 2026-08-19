import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const here = import.meta.dirname;

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': `${here}/src` },
    dedupe: ['react', 'react-dom'],
  },
  test: {
    include: ['src/**/*.test.tsx'],
    environment: 'jsdom',
    globals: true,
  },
});
