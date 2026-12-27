// Browser tests against the built app. CHROMIUM_PATH runs them on a Chromium that is already
// installed, where the pinned one can't be downloaded.

import { defineConfig } from '@playwright/test';

const port = Number(process.env.PORT ?? 4173);
const executablePath = process.env.CHROMIUM_PATH;

export default defineConfig({
  testDir: 'tests',
  testMatch: 'acceptance/**/*.spec.ts',
  forbidOnly: !!process.env.CI,
  use: {
    baseURL: `http://127.0.0.1:${port}/`,
    viewport: { width: 390, height: 844 },
    locale: 'en-US',
    launchOptions: executablePath ? { executablePath } : {},
  },
  webServer: {
    command: `npm run build && npm run preview -- --host 127.0.0.1 --port ${port} --strictPort`,
    url: `http://127.0.0.1:${port}/`,
    reuseExistingServer: false, // a server left running would test an old build
  },
});
