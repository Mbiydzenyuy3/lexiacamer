import { defineConfig } from 'vitest/config';

// Separate from the unit tests because these need a database (LEXIA_TEST_DB).
export default defineConfig({
  test: { include: ['tests/integration/**/*.test.js'], testTimeout: 30_000 },
});
