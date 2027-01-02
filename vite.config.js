import { routewasm } from 'routewasm/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [routewasm()],
  // main.js uses top-level await; MapLibre alone is about 1 MB, so don't warn about it.
  build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
  resolve: { dedupe: ['maplibre-gl'] },
});
