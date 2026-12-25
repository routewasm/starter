# RouteWasm starter

A Vite app built on [RouteWasm](https://routewasm.dev) **v1.2**: a vector map, draggable routes with live geometry previews, turn-by-turn navigation, and offline areas. Every route runs in the browser inside WebAssembly (`rwpack_engine.wasm`) with no routing server.

## Run it

1. Start the app (`npm install && npm run dev`, or open it in StackBlitz).
2. Paste your project ID (`rw_live_…`) directly into the setup card in the app — or pass `?project=rw_live_…` in the URL — or put it in `.env` as `VITE_ROUTEWASM_PROJECT`.
   No project yet? Get one free at https://app.routewasm.dev/signup.

Localhost and StackBlitz work without domain setup. The first live site that uses your project ID is locked in automatically, and you can edit allowed origins anytime under Settings in the dashboard.

## What's in it

| File | What it does |
|---|---|
| `main.js` | Resolves the project ID (`?project=`, `localStorage`, `.env`, or the setup card), normalizes browser language tags, creates the map with `createMap`, enables `prefetch: 'viewport'`, and switches between all 11 map styles and 3D terrain |
| `src/route.js` | Waypoints A and B, fast `geometryOnly` dragging with `setRoutePending`, cold-load `onProgress`, travel modes, alternatives, steps, elevation gain, and GPX export |
| `src/search.js` | From and To fields and "start from my location" |
| `src/geocoder.js` | Optional address search hook. Coordinates work out of the box |
| `src/navigate.js` | Turn-by-turn guidance with voice and rerouting, from GPS or simulation |
| `src/offline.js` | Saves the view for offline use; lists, updates, and deletes saved areas |
| `vite.config.js` | Serves `rwpack_engine.wasm` at `/wasm/` during dev and copies it into `dist/` on build |
| `.env` | Optional default project ID (`VITE_ROUTEWASM_PROJECT`) and geocoder URL |

## Links

- SDK on npm: https://www.npmjs.com/package/routewasm
- Docs: https://routewasm.dev/docs/
- AI agent guide: https://routewasm.dev/llms.txt
