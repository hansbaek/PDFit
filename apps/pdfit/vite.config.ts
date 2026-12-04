import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { readFileSync } from 'node:fs';

const { version } = JSON.parse(readFileSync('./package.json', 'utf-8')) as { version: string };

/**
 * Splits the shared startup chunk (React, router and every translation table, ~1 MB) into
 * chunks that change at different rates, so browsers cache them separately and fetch them in parallel.
 * Each group only holds modules with no imports back into app code, so no circular chunks are created.
 */
function splitStartupChunk(id: string): string | undefined {
  const normalized = id.replace(/\\/g, '/');
  if (/\/node_modules\/(react|react-dom|scheduler|react-router|react-router-dom)\//.test(normalized)) return 'vendor-react';
  if (normalized.includes('/front/i18n/catalog/')) return 'i18n-catalog';
  if (/\/front\/i18n\/[A-Za-z]+Messages\.[jt]s$/.test(normalized)) return 'i18n-messages';
  return undefined;
}

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(version),
  },
  plugins: [react()],
  server: {
    port: 15211,
    proxy: {
      '/api': {
        target: 'http://localhost:15201',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    manifest: true,
    // pdfjs-dist's legacy build is ~512 kB minified on its own and cannot be split further.
    // It is loaded lazily when a PDF opens, so allow that one library chunk; every other chunk stays under 500 kB.
    chunkSizeWarningLimit: 560,
    rollupOptions: {
      input: {
        service: path.resolve(__dirname, 'index.html'),
        viewer: path.resolve(__dirname, 'viewer/index.html'),
      },
      output: {
        manualChunks: splitStartupChunk,
      },
    },
  },
  optimizeDeps: {
    include: ['pdfjs-dist'],
  },
  worker: {
    format: 'es',
  },
});
