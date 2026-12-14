import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    setupFiles: ['tests/setup-network.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/services/**/*.ts'],
      reporter: ['text', 'json-summary', 'html'],
      reportOnFailure: true,
      thresholds: { lines: 80, statements: 80, functions: 80, branches: 80 },
    },
    include: ['tests/**/*.test.ts'],
    fileParallelism: true,
    maxWorkers: Number(process.env.HOMMIK_TEST_WORKERS ?? 4),
    reporters: ['minimal'],
    testTimeout: 20000,
    hookTimeout: 30000,
  },
});
