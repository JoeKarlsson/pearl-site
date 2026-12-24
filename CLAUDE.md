# Pearl Monroe site

- Read `DECISIONS.md` first; it outranks the docs. Then `docs/brief.md`.
- Read DESIGN.md before any visual change; update it in the same commit.
- Pearl edits the finished site herself without code or AI, so every design choice must survive her editing it in the CMS (see `docs/stack.md`, "What Pearl controls").
- Her own words go on the site verbatim; don't rewrite her copy. Mark missing facts as missing.
- Joe Pastel is Joe's handwriting; never use it on Pearl's site.
- Tests that watch motion run on virtual time (`useVirtualTime` in `preview/tests/fixtures.mjs`): wait with `page.until` or `page.advance`, never `expect.poll`, `waitForTimeout` or a real-time deadline, so a slow CI machine sees the same page as a fast Mac. Placement math lives in `preview/src/scripts/placement.js` with unit tests in `preview/tests/unit/`.
