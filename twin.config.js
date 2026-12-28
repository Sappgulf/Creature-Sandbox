// Builds src/twin.js, the picture-free simulation, as one plain script for the experiment on austinmadeit.com.
import { defineConfig } from 'vite';
export default defineConfig({ publicDir: false, build: { target: 'es2022', outDir: 'dist-twin', lib: { entry: 'src/twin.js', name: 'CreatureTwin', formats: ['iife'], fileName: () => 'twin.js' } } });
