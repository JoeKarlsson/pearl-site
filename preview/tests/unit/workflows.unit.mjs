// The alarms that tell Joe something broke, which only GitHub can run: checked here as the workflows say them.
// GitHub emails a failed run only to whoever started it, so a save of Pearl's that failed sat unseen while the
// editor told her it saved (fix commit d0c3150); and her editor lost its fields with nobody told (2026-12-16).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { parse } = createRequire(import.meta.url)('yaml');
const workflow = (name) => parse(readFileSync(new URL(`../../../.github/workflows/${name}`, import.meta.url), 'utf8'));
const testRun = workflow('test.yml');

test('a push by someone else that fails its tests or its deploy opens an issue assigned to Joe', () => {
  const job = testRun.jobs['tell-joe'];
  assert.ok(job, 'no tell-joe job');
  assert.deepEqual([...job.needs].sort(), ['deploy', 'site']);
  assert.match(job.if, /failure\(\)/);
  assert.match(job.if, /github\.event_name == 'push'/);
  assert.match(job.if, /github\.triggering_actor != github\.repository_owner/);
  assert.equal(job.permissions?.issues, 'write');
  const script = job.steps.map((s) => s.run ?? '').join('\n');
  assert.match(script, /gh issue create [^\n]*--assignee "\$OWNER"/);
  assert.match(script, /gh issue comment/, 'a second failure while one is open should comment, not open another');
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
