import { defineConfig } from 'vite';
export default defineConfig({ base: process.env.BASE ?? '/', build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 1200, modulePreload: { polyfill: false } }, worker: { format: 'es' } });
