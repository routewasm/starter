import { cpSync, createReadStream, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, join } from 'node:path';
import { defineConfig } from 'vite';

// The routing engine (valhalla_wasm.js and .wasm) ships in routewasm/dist/wasm. Bundlers don't
// copy that folder, so this plugin serves it at /wasm/ in development and copies it into the build.
const wasmDir = join(dirname(createRequire(import.meta.url).resolve('routewasm/package.json')), 'dist', 'wasm');

function routewasmEngine() {
  return {
    name: 'routewasm-engine',
    configureServer(server) {
      server.middlewares.use('/wasm', (req, res, next) => {
        const file = join(wasmDir, basename(req.url.split('?')[0]));
        if (!existsSync(file)) return next();
        res.setHeader('Content-Type', file.endsWith('.wasm') ? 'application/wasm' : 'text/javascript');
        createReadStream(file).pipe(res);
      });
    },
    writeBundle(options) {
      cpSync(wasmDir, join(options.dir, 'wasm'), { recursive: true, filter: (f) => !f.endsWith('.map') });
    },
  };
}

export default defineConfig({
  plugins: [routewasmEngine()],
  // main.js uses top-level await; MapLibre alone is about 1 MB, so don't warn about it.
  build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
  worker: { format: 'es' },
  // Keep the SDK unbundled in development so its worker and engine URLs stay intact. MapLibre
  // still needs pre-bundling, and one copy of it.
  optimizeDeps: { exclude: ['routewasm'], include: ['maplibre-gl'] },
  resolve: { dedupe: ['maplibre-gl'] },
});
