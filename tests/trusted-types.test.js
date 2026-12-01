import { describe, it, expect, vi } from 'vitest';
import {
  isAllowedScriptURL,
  installDefaultPolicy,
} from '../src/trusted-types.js';

const site = { origin: 'https://mysta3.github.io', base: '/simon_app/' };

describe('isAllowedScriptURL', () => {
  it.each([
    'https://mysta3.github.io/simon_app/sw.js',
    '/simon_app/sw.js',
    'sw.js',
  ])('allows our service worker: %s', (url) => {
    expect(isAllowedScriptURL(url, site)).toBe(true);
  });

  it.each([
    'https://evil.example/simon_app/sw.js',
    '//evil.example/simon_app/sw.js',
    'https://mysta3.github.io/other_app/sw.js',
    'https://mysta3.github.io/simon_app/evil.js',
    'https://mysta3.github.io/simon_app/sw.js?payload=1',
    'https://mysta3.github.io/simon_app/sw.js#x',
    'javascript:alert(1)',
    'data:text/javascript,alert(1)',
    'http://mysta3.github.io/simon_app/sw.js',
  ])('rejects %s', (url) => {
    expect(isAllowedScriptURL(url, site)).toBe(false);
  });
});

describe('installDefaultPolicy', () => {
  it('does nothing in browsers without Trusted Types', () => {
    expect(installDefaultPolicy({ location: { origin: site.origin } })).toBe(
      false
    );
    expect(installDefaultPolicy(undefined)).toBe(false);
  });

  it('creates only a "default" policy with script URLs and no HTML or script', () => {
    const createPolicy = vi.fn();
    const win = {
      trustedTypes: { createPolicy },
      location: { origin: site.origin },
    };
    expect(installDefaultPolicy(win)).toBe(true);
    const [name, rules] = createPolicy.mock.calls[0];
    expect(name).toBe('default');
    expect(Object.keys(rules)).toEqual(['createScriptURL']);
    expect(() => rules.createScriptURL('https://evil.example/x.js')).toThrow(
      TypeError
    );
  });
});
