import { test as base, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

// Plausible lives on Joe's server: answer its script locally so a test never depends on that server being up.
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.route('https://plausible.joekarlsson.io/**', (route) => route.fulfill({ contentType: 'application/javascript', body: '' }));
    await use(page);
  },
});
export { expect };

// Pearl edits these files in Tina, so a test that checks her words reads them here rather than copying them.
export const content = (name) => JSON.parse(readFileSync(new URL(`../src/content/${name}.json`, import.meta.url), 'utf8'));
