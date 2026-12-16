import { defineConfig } from 'vitest/config';

// node:sqlite still prints an ExperimentalWarning on Node 24; it is the only warning silenced.
export default defineConfig({
  test: { include: ['test/**/*.test.ts'], execArgv: ['--disable-warning=ExperimentalWarning'] },
});
