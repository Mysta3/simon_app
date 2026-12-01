import { defineConfig } from 'vite';

// GitHub Pages serves this repo at https://mysta3.github.io/simon_app/
export default defineConfig({
  base: '/simon_app/',
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
  },
});
