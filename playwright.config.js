import { defineConfig, devices } from '@playwright/test';

// The built app with its service worker, not the dev server: offline is the
// point of this product. LEXIA_TEST_DB must have the schema already
// (supabase/tests/run.sh --schema-only).
const API = 54399;
const APP = 4199;
export default defineConfig({
  testDir: 'tests/e2e',
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${APP}`,
    trace: 'retain-on-failure',
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined },
  },
  projects: [{ name: 'phone', use: { ...devices['Pixel 5'] } }],
  webServer: [
    { command: `node tests/support/fake-supabase.mjs ${API}`, port: API, reuseExistingServer: false },
    {
      command: `npx vite build --outDir dist-e2e --emptyOutDir && npx vite preview --outDir dist-e2e --host 127.0.0.1 --port ${APP} --strictPort`,
      port: APP, timeout: 120_000, reuseExistingServer: false,
      env: { VITE_SUPABASE_URL: `http://127.0.0.1:${API}`, VITE_SUPABASE_ANON_KEY: 'test-anon-key' },
    },
  ],
});
