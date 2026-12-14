import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  base: './',
  server: {
    fs: { allow: [fileURLToPath(new URL('../', import.meta.url))] },
    proxy: { '/api': 'http://127.0.0.1:3100' },
  },
  // Обычный скрипт позволяет открывать dist/index.html с диска без сервера.
  build: {
    modulePreload: false,
    cssCodeSplit: false,
    rollupOptions: { output: { format: 'iife', inlineDynamicImports: true } },
  },
  plugins: [
    {
      name: 'offline-preview',
      apply: 'build',
      transformIndexHtml(html) {
        return html.replace('type="module"', 'defer').replaceAll(' crossorigin', '');
      },
    },
  ],
});
