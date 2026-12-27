// Builds the app into dist/ with relative addresses, so it works from any folder of a site.

import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  test: { exclude: ['**/node_modules/**', '**/*.spec.ts'] }, // *.spec.ts is Playwright's
});
