import { defineConfig } from 'vite';

export default defineConfig({
  root: 'src',
  publicDir: false,
  server: {
    host: '127.0.0.1',
    fs: { allow: ['src', 'node_modules'] },
  },
  build: { outDir: '../dist', emptyOutDir: true },
});
