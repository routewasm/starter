# RouteWasm starter

A Vite app built on [RouteWasm](https://routewasm.dev) **4.0**: a vector map, 60 fps draggable routes with progressive dashed-to-solid rendering, on-device search, turn-by-turn navigation, and offline OPFS areas. Every route runs in the browser inside freestanding WebAssembly (`rw-core.wasm` + lazy `rw-odin.wasm` / `rw-search.wasm`) with no routing server.

## Run it

1. Start the app (`npm install && npm run dev`, or open it in StackBlitz).
2. Paste your project ID (`rw_live_…`) directly into the setup card in the app — or pass `?project=rw_live_…` in the URL — or put it in `.env` as `VITE_ROUTEWASM_PROJECT`.
   No project yet? Get one free at https://app.routewasm.dev/signup.

Localhost and StackBlitz work without domain setup. The first live site that uses your project ID is locked in automatically, and you can edit allowed origins anytime under Settings in the dashboard.

## What's in it

| File | What it does |
|---|---|
| `main.js` | Resolves the project ID (`?project=`, `localStorage`, `.env`, or the setup card), creates the map with `createMap` from `routewasm/map`, and switches between all 11 map styles and 3D terrain |
| `src/route.js` | Waypoints A and B, `router.plan()` / progressive `showPlan()`, travel modes, alternatives, steps, elevation gain, and GPX export |
| `src/search.js` | From and To fields powered by on-device `rw.search` and "start from my location" |
| `src/geocoder.js` | Coordinates parser + `rw.search.suggest()` wrapper |
| `src/navigate.js` | Turn-by-turn guidance with `createNavigator(plan, { router })` from `routewasm/nav`, voice, sliding 50 km narration window, and rerouting |
| `src/offline.js` | Plans and saves the current view to OPFS via `rw.offline.downloadArea()`; lists and deletes saved areas |
| `vite.config.js` | One-liner `routewasm()` plugin from `routewasm/vite` — serves/copies only content-hashed `wasm/immutable/*.wasm` |
| `.env` | Optional default project ID (`VITE_ROUTEWASM_PROJECT`) |

## Links

- SDK on npm: https://www.npmjs.com/package/routewasm
- Docs: https://routewasm.dev/docs/
- AI agent guide: https://routewasm.dev/llms.txt
