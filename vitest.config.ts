import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      reportsDirectory: 'coverage',
      include: ['src/**'],
      exclude: [
        // WebGL render components can't run in jsdom; their logic lives in src/lib (covered).
        'src/museum/**',
        'src/app/**/layout.tsx',
        'src/app/**/page.tsx',
        '**/*.test.*',
        // Owned and tested by the A2TS session.
        'src/modules/truth-lens/**',
      ],
    },
  },
});
