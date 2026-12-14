import { defineConfig } from 'vitest/config';

/**
 * Unit tests only (pure logic: schedulers, layout maths, clock offsets, parsers). Browser flows live in e2e/.
 * While working: `npm test -- related src/path/file.ts` runs only the tests that depend on the changed file.
 */
export default defineConfig({
  esbuild: { jsx: 'automatic' },
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'node',
    // Quiet: one dot per test, then failures and the summary.
    reporters: ['dot'],
  },
});
