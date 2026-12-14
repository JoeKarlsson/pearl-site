import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pullFailedJobs } from './pull-retry.mjs';

const step = (name, conclusion) => ({ name, status: 'completed', conclusion });

test('a job whose image download failed or was cut off is named', () => {
  const jobs = [
    { name: 'site (desktop-safari, 1, 1)', steps: [step('Set up job', 'success'), step('Initialize containers', 'cancelled')] },
    { name: 'site (phone, 1, 1)', steps: [step('Set up job', 'success'), step('Initialize containers', 'failure')] },
  ];
  assert.deepEqual(pullFailedJobs(jobs), ['site (desktop-safari, 1, 1)', 'site (phone, 1, 1)']);
});

test('a job that downloaded its image and then failed a test is not, so a real failure stays red', () => {
  const jobs = [{ name: 'site (desktop, 1, 2)', steps: [step('Initialize containers', 'success'), step('Run npm test', 'failure')] }];
  assert.deepEqual(pullFailedJobs(jobs), []);
});

test('jobs with no container, or not yet started, are not', () => {
  assert.deepEqual(pullFailedJobs([{ name: 'lane', steps: [step('Set up job', 'success')] }, { name: 'deploy', steps: [] }]), []);
});
