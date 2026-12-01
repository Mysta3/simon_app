import { describe, it, expect } from 'vitest';
import { CSP } from '../vite.config.js';

// Policy-as-code: these tests fail if someone loosens the CSP.
const directives = new Map(
  CSP.split(';')
    .map((d) => d.trim().split(/\s+/))
    .map(([name, ...values]) => [name, values])
);

describe('Content Security Policy', () => {
  it('never allows inline script, eval, or wildcard sources', () => {
    expect(CSP).not.toMatch(
      /'unsafe-inline'|'unsafe-eval'|'unsafe-hashes'|'strict-dynamic'/
    );
    expect(CSP).not.toMatch(/(^|\s)\*(\s|;|$)/);
    expect(CSP).not.toMatch(/https?:/);
  });

  it.each([
    ['default-src', ["'self'"]],
    ['script-src', ["'self'"]],
    ['style-src', ["'self'"]],
    ['object-src', ["'none'"]],
    ['base-uri', ["'self'"]],
    ['require-trusted-types-for', ["'script'"]],
    ['trusted-types', ['default']],
  ])('%s is locked down', (name, values) => {
    expect(directives.get(name)).toEqual(values);
  });

  it('only images may use data: URLs (NES.css icons)', () => {
    for (const [name, values] of directives) {
      if (name !== 'img-src') expect(values).not.toContain('data:');
    }
  });

  it('upgrades any accidental http:// request', () => {
    expect(directives.has('upgrade-insecure-requests')).toBe(true);
  });
});
