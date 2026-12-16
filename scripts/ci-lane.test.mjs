import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pickLane } from './ci-lane.mjs';

// CI pipes the changed files to the script on the command line; from a folder with a space in its path it once
// printed nothing, which the deploy guard read as "a newer push deploys" (fix commit d9b8353)
test('run from a folder with a space in its path, it still prints the lane', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ci lane '));
  try {
    mkdirSync(join(dir, 'with space'));
    const script = join(dir, 'with space', 'ci-lane.mjs');
    copyFileSync(new URL('./ci-lane.mjs', import.meta.url), script);
    assert.equal(execFileSync('node', [script], { input: 'docs/stack.md\n' }).toString(), 'docs\n');
  } finally {
    rmSync(dir, { recursive: true });
  }
});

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
