import { defineConfig } from 'vite';

import localApi from './server/vite-api.js';

export default defineConfig({
  plugins: [localApi],
  root: 'src',
  publicDir: false,
  server: {
    host: '127.0.0.1',
    fs: { allow: ['src', 'node_modules'], deny: ['**/daten/**', '**/*.pdf', '**/.dev.vars*', '**/.env*', '**/.git/**'] },
  },
  build: { outDir: '../dist', emptyOutDir: true },
});
