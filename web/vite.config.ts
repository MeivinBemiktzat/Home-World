import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    outDir: '../android/app/src/main/assets/www',
    emptyOutDir: true,
    target: 'es2019',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 2000,
    modulePreload: { polyfill: false },
  },
  server: { host: true },
});
