import { defineConfig, devices } from '@playwright/test';

// Each worktree serves its own build: reusing a server already on the port would test another checkout.
const port = process.env.PORT ?? 8799;

// Runs against `astro preview` on the built site (`npm test` builds first: the specs read its files as they load), which runs the Worker in Cloudflare's own runtime, so its real headers, redirects and 404s are tested.
export default defineConfig({
  testDir: 'tests',
  // CI's content lane (a push that only changes Pearl's words and lists, so a Tina save) runs only the tests tagged
  // @gate: what her content can break (the build, pages loading clean, links, pictures, the shop's checkout, the editor
  // itself). Design and motion tests run on code pushes and nightly, where a failure opens an issue for Joe instead of
  // keeping her save off the site (Joe, DECISIONS.md 2026-12-17).
  grep: process.env.CONTENT_ONLY ? /@gate/ : undefined,
  fullyParallel: true,
  // CI's runner (a public repo's) has 4 cores, and Playwright's default would use only half of them
  workers: process.env.CI ? 4 : undefined,
  forbidOnly: !!process.env.CI,
  // CI never draws a missing baseline: one that isn't committed would pass every run
  updateSnapshots: process.env.CI ? 'none' : 'missing',
  snapshotPathTemplate: '{testDir}/__screenshots__/{arg}-{projectName}{ext}',
  reporter: process.env.CI ? [['list'], ['github']] : [['list']],
  // a failure leaves a trace (DOM, network, screenshots) in test-results/; CI uploads it
  use: { baseURL: `http://localhost:${port}`, trace: 'retain-on-failure' },
  webServer: { command: `npx astro preview --port ${port} --ignore-lock`, url: `http://localhost:${port}/`, reuseExistingServer: false, timeout: 120_000 },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
    // iPhone Safari's engine: a smoke run of every page (loads, no errors, fits, axe) plus the touch features,
    // since a full second phone run doubles CI's time
    { name: 'iphone', use: { ...devices['iPhone 15'] }, grep: /loads clean|sticker sheet|typewriter/ },
    // Joe's browser: Firefox sends a right-click's contextmenu while the button is still down, unlike Chrome
    { name: 'desktop-firefox', use: { ...devices['Desktop Firefox'], viewport: { width: 1440, height: 900 } }, grep: /right-click|the editor connects/ },
  ],
});
