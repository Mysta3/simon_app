# Security Policy

## Reporting a vulnerability

Please report security issues privately through GitHub's
[private vulnerability reporting](https://github.com/Mysta3/simon_app/security/advisories/new)
(Security tab > Report a vulnerability). Do not open a public issue.

Include what you found, steps to reproduce, and the impact you expect. You can
expect an acknowledgement within 7 days. Confirmed issues are fixed on a
feature branch, released through the normal PR process, and credited in the
advisory unless you ask otherwise.

**In scope:** the game at https://mysta3.github.io/simon_app/, this repository's
source, its build, and its GitHub Actions workflows.
**Out of scope:** GitHub and GitHub Pages infrastructure, and findings that
depend on an already compromised device or browser.

## Supported versions

Only the latest version on `master` (what is live on GitHub Pages) is
supported. The service worker update prompt moves installed copies to it.

## How the app is protected

Simon Says is a static, client-only game: no server, no accounts, no personal
data. The realistic threats are getting script to run in the page, a poisoned
supply chain, and a bad service worker that persists on players' devices.

| Control                                                                                                                                                             | Protects against                                                     | Where                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------- |
| No third-party origins at runtime (fonts, NES.css bundled)                                                                                                          | CDN compromise, tracking                                             | `src/main.js`                                           |
| Strict Content Security Policy, all sources `'self'`                                                                                                                | Injected or third-party script                                       | `vite.config.js` (`CSP`), tested in `tests/csp.test.js` |
| Trusted Types, one `default` policy that only allows `sw.js`                                                                                                        | DOM XSS through `innerHTML` and similar sinks                        | `src/trusted-types.js`                                  |
| ESLint bans HTML-injection sinks; DOM writes use `textContent`                                                                                                      | XSS introduced by future code                                        | `eslint.config.js`                                      |
| Untrusted-data handling for saved scores and settings                                                                                                               | Tampered `localStorage`                                              | `src/storage.js`                                        |
| Player names: allowlist (letters, numbers, spaces, `. ' -`, 12 max), NFC-normalized, rendered with `textContent` only; saved high scores re-validated on every load | XSS, trojan-source and bidi tricks in names, tampered `localStorage` | `src/scores.js`, `src/ui.js`                            |
| `Referrer-Policy: no-referrer`                                                                                                                                      | Leaking page URLs to other sites                                     | `vite.config.js`                                        |
| HTTPS only (github.io is HSTS preloaded, Pages enforces HTTPS)                                                                                                      | Tampering in transit, service worker hijack                          | GitHub Pages settings                                   |
| Same-origin precache only; updates wait for the player                                                                                                              | Cache poisoning, mid-game swaps                                      | `vite.config.js`, `src/pwa.js`                          |
| Pinned dependencies, lockfile, `npm ci --ignore-scripts`, overrides for patched transitive packages                                                                 | Malicious or vulnerable packages                                     | `package.json`, CI                                      |
| GitHub Actions pinned to commit SHAs, least-privilege `permissions`                                                                                                 | Compromised or over-privileged CI                                    | `.github/workflows`                                     |
| CodeQL (security-extended), Dependency Review, `npm audit`, Dependabot                                                                                              | Vulnerable code and dependencies                                     | `.github/workflows`                                     |
| Playwright end-to-end attack tests (15 attack kinds), mutation-tested                                                                                               | Controls silently regressing                                         | `e2e/security.spec.js`                                  |
| OWASP ZAP baseline (passive DAST) of the live site after every deploy and weekly; triaged in `.zap/rules.tsv`                                                       | Misconfiguration in what is actually deployed                        | `.github/workflows/zap.yml`                             |
| Protected `master`: PR + passing checks required, no force push or deletion                                                                                         | Unreviewed changes                                                   | Repository ruleset                                      |
| Secret scanning with push protection                                                                                                                                | Leaked credentials                                                   | Repository settings                                     |

## Accepted risks

GitHub Pages cannot send custom response headers, so these controls are not
available. Each is accepted because the impact on this app is low; revisit if
the game moves to a host with header support (Netlify, Cloudflare Pages, Azure
Static Web Apps) or gains accounts, purchases, or user content.

| Gap                                                        | Why it is accepted                                                                                                                                                      |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No `frame-ancestors` / `X-Frame-Options` (clickjacking)    | No sensitive actions to trick a player into; worst case is someone framing the game                                                                                     |
| No `Permissions-Policy` header                             | The app requests no camera, microphone, location or similar permissions                                                                                                 |
| No `Cross-Origin-Opener-Policy`                            | No cross-window data worth isolating; outbound links use `rel="noopener noreferrer"`                                                                                    |
| CSP delivered by `<meta>`: no violation reporting          | No backend to receive reports; CSP behaviour is covered by automated browser tests                                                                                      |
| No `X-Content-Type-Options: nosniff` (ZAP 10021)           | Every file is served with a correct Content-Type and none is user supplied, so there is nothing for a browser to mis-sniff into script                                  |
| `Access-Control-Allow-Origin: *` on every file (ZAP 10098) | Set by GitHub Pages. Any site can read these public files, which is harmless without logins, cookies or private data. It would be a real issue on an authenticated API. |
| Short `max-age` caching set by the host (ZAP 10015)        | Public static files; the service worker decides when a new version is used                                                                                              |
| `img-src` allows `data:`                                   | Needed for NES.css icons; images cannot run script                                                                                                                      |
| `game-over.mp3` source not recorded                        | Licensing, not security; see CREDITS.md                                                                                                                                 |

## Scan triage

Scanner output is not a list of vulnerabilities. Each ZAP finding is checked
for scope (is it this app?), context (does the condition matter here?) and
evidence (did the scanner see what it thinks it saw), then recorded in
`.zap/rules.tsv`: `INFO` for an accepted risk listed above, `IGNORE` only for a
false positive. Unlisted findings stay `WARN` and fail the scan, so only new
issues need attention. The first scan (v2.0.0) raised 20 warnings: 8 were on
other parts of `mysta3.github.io` (out of scope for this repo), 9 are the
accepted risks above, and 3 were false positives.

## Incident runbook

**A broken or malicious service worker reached players.** Installed copies
keep serving cached files even after the site is fixed.

1. Go to Actions > Deploy to GitHub Pages > Run workflow, tick
   _EMERGENCY: ship the service worker kill switch_, and run it on `master`.
2. That deploy replaces `sw.js` with `security/sw-kill-switch.js`. On each
   player's next visit it deletes this site's caches, unregisters itself and
   reloads the page from the network.
3. Fix the root cause on a branch and merge it normally. The next regular
   deploy restores the real service worker.

**A dependency or Action is reported compromised.**

1. Check whether the affected version is in `package-lock.json` or pinned in
   `.github/workflows`.
2. Pin to a safe version (or add an `overrides` entry) on a branch; CI,
   Dependency Review and CodeQL must pass before merge.
3. If a compromised version was deployed, also ship the kill switch above.

**A secret was committed.** Revoke it at its provider first, then remove it
from the code. Deleting it from git history alone is not enough.
