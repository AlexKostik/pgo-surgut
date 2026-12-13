import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  build: { assetsInlineLimit: 16000, modulePreload: false },
  server: {
    fs: { allow: [fileURLToPath(new URL('../', import.meta.url))] },
    proxy: { '/api': 'http://127.0.0.1:3100' }
  }
});
