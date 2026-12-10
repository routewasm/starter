# RouteWasm starter

A Vite app with a [RouteWasm](https://routewasm.dev) map. Click twice on the map and the bike route between the two points is worked out in your browser.

## Run it

1. Put your project ID in `.env`. It's on your dashboard at https://app.routewasm.dev/app. If you don't have one yet, sign up free at https://app.routewasm.dev/signup.
2. `npm install`
3. `npm run dev`

Localhost and StackBlitz work without any setup. The first live site that uses your project ID is locked in automatically, and we email you when that happens. You can change the list under Settings in the dashboard.

## Files

- `main.js` creates the map with `createMap` from `routewasm/map` and routes between your clicks.
- `vite.config.js` serves the routing engine at `/wasm/` and copies it into `dist/` on build.
- `.env` holds the project ID. It's public, so you can commit it.

Docs: https://routewasm.dev/llms.txt
