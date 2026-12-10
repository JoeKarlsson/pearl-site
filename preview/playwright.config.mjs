import { defineConfig, devices } from '@playwright/test';

// Runs against `wrangler dev` on the built site, so the Worker's real headers, redirects and 404s are tested.
export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:8799' },
  webServer: { command: 'npm run build && npx wrangler dev --port 8799', url: 'http://localhost:8799/', reuseExistingServer: true, timeout: 120_000 },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
});
