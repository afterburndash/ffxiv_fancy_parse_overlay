import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative assets let both pages be served from any static path or preview
  // server inside OverlayPlugin. Serve dist/ over HTTP; Chromium blocks module
  // imports when HTML is opened directly from file://.
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
  },
  build: {
    sourcemap: false,
    // ECharts is deliberately split into a lazy chunk and only fetched when a
    // real DPS trend exists. Its size does not affect initial overlay startup.
    chunkSizeWarningLimit: 600,
    // Two HTML entry points share the same source tree:
    //   index.html   — detailed dashboard for a second monitor
    //   overlay.html — compact transparent in-game overlay
    rolldownOptions: {
      input: {
        dashboard: fileURLToPath(new URL('./index.html', import.meta.url)),
        overlay: fileURLToPath(new URL('./overlay.html', import.meta.url)),
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],
    restoreMocks: true,
    clearMocks: true,
  },
});
