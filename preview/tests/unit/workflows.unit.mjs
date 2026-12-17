// The alarms that tell Joe something broke, which only GitHub can run: checked here as the workflows say them.
// GitHub emails a failed run only to whoever started it, so a save of Pearl's that failed sat unseen while the
// editor told her it saved (fix commit d0c3150); and her editor lost its fields with nobody told (2026-12-16).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, chmodSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { parse } from 'yaml';

const workflow = (name) => parse(readFileSync(new URL(`../../../.github/workflows/${name}`, import.meta.url), 'utf8'));
const testRun = workflow('test.yml');
// the label a tell-joe job files its issue under, through scripts/tell-joe.sh
const tellsJoeUnder = (job) => job.steps.map((s) => s.run ?? '').join('\n').match(/scripts\/tell-joe\.sh (\S+)/)?.[1];

// scripts/tell-joe.sh with a stand-in gh that logs its arguments and finds an open issue only when told to
const runTellJoe = (openIssue) => {
  const bin = mkdtempSync(`${tmpdir()}/gh-`);
  writeFileSync(`${bin}/gh`, `#!/bin/sh\necho "$*" >> ${bin}/log\n[ "$1 $2" = "issue list" ] && echo "${openIssue}"\nexit 0\n`);
  chmodSync(`${bin}/gh`, 0o755);
  execFileSync(new URL('../../../scripts/tell-joe.sh', import.meta.url).pathname, ['some-label', 'what it means', 'A title', 'the body'], {
    env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, OWNER: 'JoeKarlsson' },
  });
  return readFileSync(`${bin}/log`, 'utf8');
};

test('tell-joe.sh opens an issue assigned to Joe, or comments on the one already open', () => {
  const opened = runTellJoe('');
  assert.match(opened, /issue create --title A title --label some-label --assignee JoeKarlsson --body the body/);
  assert.doesNotMatch(opened, /issue comment/);
  const commented = runTellJoe('9');
  assert.match(commented, /issue comment 9 --body the body/);
  assert.doesNotMatch(commented, /issue create/);
});

test('a push by someone else that fails its tests or its deploy opens an issue assigned to Joe', () => {
  const job = testRun.jobs['tell-joe'];
  assert.ok(job, 'no tell-joe job');
  assert.deepEqual([...job.needs].sort(), ['deploy', 'site']);
  assert.match(job.if, /failure\(\)/);
  assert.match(job.if, /github\.event_name == 'push'/);
  assert.match(job.if, /github\.triggering_actor != github\.repository_owner/);
  assert.equal(job.permissions?.issues, 'write');
  assert.equal(tellsJoeUnder(job), 'save-failed');
});

test('every deploy checks the live editor gets its form fields, and so does a daily run', () => {
  const steps = testRun.jobs.deploy.steps.map((s) => s.run ?? '');
  const deployAt = steps.findIndex((r) => r.includes('wrangler deploy'));
  const checkAt = steps.findIndex((r) => r.includes('scripts/editor-fields.mjs'));
  assert.ok(deployAt >= 0 && checkAt > deployAt, 'the editor check runs after the deploy');
  const daily = workflow('editor.yml');
  assert.ok(daily.on.schedule?.some((s) => /^\d+ \d+ \* \* \*$/.test(s.cron)), 'editor.yml runs every day');
  assert.ok(Object.values(daily.jobs).some((j) => j.steps.some((s) => s.run?.includes('scripts/editor-fields.mjs'))));
});

// Pearl's saves run only the @gate tests, so the rest run on main every night and a failure tells Joe
// (DECISIONS.md 2026-12-17)
test('every night the full test run checks main and a failure opens an issue assigned to Joe', () => {
  const nightly = workflow('nightly.yml');
  assert.ok(nightly.on.schedule?.some((s) => /^\d+ \d+ \* \* \*$/.test(s.cron)), 'nightly.yml runs every day');
  assert.ok('workflow_call' in testRun.on, 'test.yml can be called');
  assert.equal(nightly.jobs.test.uses, '$/.github/workflows/test.yml');
  const job = nightly.jobs['tell-joe'];
  assert.deepEqual([job.needs].flat(), ['test']);
  assert.match(job.if, /failure\(\)/);
  assert.equal(tellsJoeUnder(job), 'nightly-failed');
  // the nightly run of the commit a push is still testing must not cancel that push's run
  assert.match(testRun.concurrency.group, /github\.event_name \}\}-/);
});

// a test that fails even once in the weekly stress run is a broken test (Joe, 2026-12-17)
test('every week every test runs over and over in every browser, and one failure opens an issue', () => {
  const flakes = workflow('flakes.yml');
  assert.ok(flakes.on.schedule?.length, 'flakes.yml runs on a schedule');
  assert.match(flakes.jobs.stress.strategy.matrix.project, /desktop-safari.*desktop-firefox|desktop-firefox.*desktop-safari/);
  assert.ok(flakes.jobs.stress.steps.some((s) => /--repeat-each/.test(s.run ?? '')));
  assert.match(flakes.jobs['tell-joe'].if, /failure\(\)/);
  assert.equal(tellsJoeUnder(flakes.jobs['tell-joe']), 'flaky-test');
});
