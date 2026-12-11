import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickLane } from './ci-lane.mjs';

test('a Tina save is the content lane', () => {
  assert.equal(pickLane(['preview/src/content/settings/site.json']), 'content');
});

test('notes and docs alone run nothing', () => {
  assert.equal(pickLane(['DECISIONS.md', 'docs/stack.md', 'docs/notes/plan.png']), 'docs');
});

test('content with a doc beside it is still the content lane', () => {
  assert.equal(pickLane(['DECISIONS.md', 'preview/src/content/pages/about.json']), 'content');
});

test('any code, style, test, workflow or image runs everything', () => {
  for (const path of [
    'preview/src/components/Desk.astro',
    'preview/src/styles/site.css',
    'preview/tests/site.spec.mjs',
    '.github/workflows/test.yml',
    'preview/public/kit/new-photo.jpg',
    'preview/tina/config.ts',
    'preview/README.md',
  ]) {
    assert.equal(pickLane(['preview/src/content/pages/about.json', path]), 'full', path);
  }
});

test('a push whose files could not be listed runs everything', () => {
  assert.equal(pickLane([]), 'full');
});
