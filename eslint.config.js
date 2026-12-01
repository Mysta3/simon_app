import js from '@eslint/js';
import globals from 'globals';
import security from 'eslint-plugin-security';

export default [
  { ignores: ['dist/', 'node_modules/', 'coverage/'] },
  js.configs.recommended,
  security.configs.recommended,
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...globals.browser,
      },
    },
    rules: {
      // No console output in shipped code (Phase 1 removed the debug logs that leaked the sequence).
      'no-console': 'error',
      'no-self-compare': 'error',
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      // HTML-injection sinks. The CSP's Trusted Types would block these at
      // runtime anyway; this catches them in CI before they ship.
      'no-restricted-properties': [
        'error',
        { property: 'innerHTML', message: 'Use textContent or DOM methods.' },
        { property: 'outerHTML', message: 'Use DOM methods.' },
        { property: 'insertAdjacentHTML', message: 'Use DOM methods.' },
        {
          object: 'document',
          property: 'write',
          message: 'Never use document.write.',
        },
        {
          object: 'document',
          property: 'writeln',
          message: 'Never use document.writeln.',
        },
      ],
    },
  },
  {
    files: ['security/sw-*.js'],
    languageOptions: {
      sourceType: 'script',
      globals: { ...globals.serviceworker },
    },
  },
  {
    files: ['*.config.js'],
    languageOptions: { globals: { ...globals.node } },
  },
];
