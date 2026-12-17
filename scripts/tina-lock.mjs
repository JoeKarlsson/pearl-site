// Fails when the committed tina-lock.json is out of step with tina/schema.ts: node scripts/tina-lock.mjs <committed> <rebuilt>
// A field's `options` are left out. The home page's series and products lists are built from Pearl's content, so her
// reordering, renaming or adding one changes them, and that must not keep her save off the site. Tina Cloud's index
// doesn't use them: the lock's `graphql` and `lookup` parts, compared here in full, come out the same either way.
import { readFileSync, realpathSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { pathToFileURL } from 'node:url';

const withoutOptions = (lock) => ({
  ...lock,
  schema: JSON.parse(JSON.stringify(lock.schema, (key, value) => (key === 'options' && Array.isArray(value) ? undefined : value))),
});

export const sameSchema = (committed, rebuilt) => isDeepStrictEqual(withoutOptions(committed), withoutOptions(rebuilt));

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const [committed, rebuilt] = process.argv.slice(2).map((path) => JSON.parse(readFileSync(path, 'utf8')));
  if (!sameSchema(committed, rebuilt)) {
    console.error('tina-lock.json is out of step with tina/schema.ts: run `npm run cms` in preview/ and commit the lock');
    process.exit(1);
  }
}
