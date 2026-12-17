import { defineConfig, devices } from '@playwright/test';

// Each worktree serves its own build: reusing a server already on the port would test another checkout.
const port = process.env.PORT ?? 8799;

// Runs against `wrangler dev` on the built site (`npm test` builds first: the specs read dist/ as they load), so the Worker's real headers, redirects and 404s are tested.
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
  webServer: { command: `npx wrangler dev --port ${port}`, url: `http://localhost:${port}/`, reuseExistingServer: false, timeout: 120_000 },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
    // iPhone Safari's engine: a smoke run of every page (loads, no errors, fits, axe) plus the touch features,
    // since a full second phone run doubles CI's time
    { name: 'iphone', use: { ...devices['iPhone 15'] }, grep: /loads clean|sticker sheet|typewriter/ },
    // Safari on a Mac: the motion runs on computers, and WebKit lays out a page its own way. Linux WebKit (CI's)
    // paints in software on the page's own thread, and measured on CI's runner (2026-12-14) a home-page frame of
    // the tests' virtual time costs 52 ms against Chrome's 3, so a test there takes about ten times its simulated
    // time. Results don't depend on that (tests/fixtures.mjs), so this budget only lets a slow, right run finish.
    // Joe's browser: Firefox sends a right-click's contextmenu while the button is still down, unlike Chrome
    { name: 'desktop-firefox', use: { ...devices['Desktop Firefox'], viewport: { width: 1440, height: 900 } }, grep: /right-click/ },
    { name: 'desktop-safari', use: { ...devices['Desktop Safari'], viewport: { width: 1440, height: 900 } }, testMatch: 'motion.spec.mjs', timeout: 120_000 },
  ],
});
