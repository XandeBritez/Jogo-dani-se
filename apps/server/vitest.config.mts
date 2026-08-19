import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Os testes do motor usam `.test.ts`; `.spec.ts` continua com o Jest do Nest.
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
