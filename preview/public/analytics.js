// Not bundled: Vite would inline a file this small as a data: URL, which the CSP blocks.
// Queues Plausible events until its script (the next tag in Layout.astro) loads, and sends a 404 from the
// not-found page and the first uncaught error on a page, so breakage on the live site shows up.
// Plausible itself skips headless browsers (navigator.webdriver) and sets no cookies.
window.plausible = window.plausible || function () { (window.plausible.q = window.plausible.q || []).push(arguments); };

if (document.querySelector('[data-page="not-found"]')) window.plausible('404', { props: { path: location.pathname } });

// Browser extensions throw into the page too; those aren't the site's errors. The site creates no
// Trusted Types policies, so any policy error is an extension's.
const isFromExtension = (message, source) =>
  /^(chrome|moz|safari-web)-extension:\/\//.test(source) || /trusted-types|TrustedTypePolicy/i.test(message);
let reported = false;
const report = (message, source) => {
  message = String(message);
  if (reported || isFromExtension(message, source)) return;
  reported = true;
  window.plausible('JS Error', { props: { message: message.slice(0, 200), source, path: location.pathname } });
};
addEventListener('error', (e) => report(e.message, `${e.filename}:${e.lineno}`));
addEventListener('unhandledrejection', (e) => report(e.reason, 'promise'));
