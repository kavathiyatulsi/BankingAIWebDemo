import { defineConfig } from 'vitest/config'

export default defineConfig({
  root: 'apps/api',
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts'],
    testTimeout: 10_000,
    hookTimeout: 10_000,
    coverage: {
      thresholds: {
        lines: 80,
        statements: 80,
        functions: 80,
      },
    },
  },
})
