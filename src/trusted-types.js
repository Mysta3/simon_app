// Trusted Types: with `require-trusted-types-for 'script'` in the CSP, the
// browser refuses plain strings at dangerous DOM sinks (innerHTML,
// document.write, script URLs...). This "default" policy is the only one the
// CSP allows. It approves exactly one thing: registering our own service
// worker. It defines no createHTML or createScript, so any attempt to inject
// HTML or script from a string is rejected.

/**
 * True only for this site's own service worker script.
 * @param {string} url
 * @param {{ origin: string, base: string }} site
 */
export function isAllowedScriptURL(url, { origin, base }) {
  let parsed;
  try {
    parsed = new URL(url, origin + base);
  } catch {
    return false;
  }
  return (
    parsed.origin === origin &&
    parsed.pathname === `${base}sw.js` &&
    parsed.search === '' &&
    parsed.hash === ''
  );
}

export function installDefaultPolicy(win = globalThis.window) {
  const tt = win?.trustedTypes;
  if (!tt?.createPolicy) return false; // browser without Trusted Types
  const site = { origin: win.location.origin, base: import.meta.env.BASE_URL };
  tt.createPolicy('default', {
    createScriptURL(url) {
      if (isAllowedScriptURL(url, site)) return url;
      throw new TypeError(`Trusted Types blocked script URL: ${url}`);
    },
  });
  return true;
}
