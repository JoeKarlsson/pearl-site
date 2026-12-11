import { test as base, expect } from '@playwright/test';

// Plausible lives on Joe's server: answer its script locally so a test never depends on that server being up.
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.route('https://plausible.joekarlsson.io/**', (route) => route.fulfill({ contentType: 'application/javascript', body: '' }));
    await use(page);
  },
});
export { expect };
