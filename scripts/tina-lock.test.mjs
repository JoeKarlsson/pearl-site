import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sameSchema } from './tina-lock.mjs';

const lock = (fields, graphql = {}) => ({ schema: { collections: [{ name: 'site', fields }] }, lookup: {}, graphql });
const picker = (...slugs) => ({ name: 'homeSeries', type: 'string', options: slugs.map((value) => ({ value, label: value })) });

// Pearl moved "dirty kiss" down her series list and the lock check kept the save off the site (2026-12-17)
test('a series she moves, adds or removes is not a schema change', () => {
  assert.ok(sameSchema(lock([picker('dirty-kiss', 'collages')]), lock([picker('collages', 'dirty-kiss')])));
  assert.ok(sameSchema(lock([picker('collages')]), lock([picker('collages', 'new-series')])));
});

test('a field added, renamed or retyped without the lock is caught, and so is a changed index', () => {
  const committed = lock([picker('collages')]);
  assert.ok(!sameSchema(committed, lock([picker('collages'), { name: 'note', type: 'string' }])));
  assert.ok(!sameSchema(committed, lock([{ ...picker('collages'), name: 'homeWork' }])));
  assert.ok(!sameSchema(committed, lock([{ ...picker('collages'), type: 'number' }])));
  assert.ok(!sameSchema(committed, lock([picker('collages')], { definitions: ['new'] })));
});
