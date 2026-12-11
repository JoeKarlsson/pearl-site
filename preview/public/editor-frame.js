// Tina's editor bridge (/admin/bridge.js) writes the page's editable parts with innerHTML, which this site's
// Trusted Types rule (public/_headers) forbids. Only when the page is shown inside this site's own editor, a
// default policy lets those writes through; visitors' pages keep the rule. Reading window.top's location throws
// for any other site's frame, and the CSP's frame-ancestors 'self' keeps other sites from framing the page at all.
let inEditor = false;
try {
  inEditor = window.top !== window.self && window.top.location.pathname.startsWith('/admin');
} catch {
  inEditor = false;
}
if (inEditor && window.trustedTypes) window.trustedTypes.createPolicy('default', { createHTML: (html) => html });
