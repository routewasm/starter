# RouteWasm starter

A Vite app built on [RouteWasm](https://routewasm.dev): a map, routes you can drag, turn-by-turn navigation and offline areas. Every route is worked out in the browser, with no routing server.

## Run it

1. Put your project ID in `.env`. It's on your dashboard at https://app.routewasm.dev/app. If you don't have one yet, sign up free at https://app.routewasm.dev/signup.
2. `npm install`
3. `npm run dev`

Localhost and StackBlitz work without any setup. The first live site that uses your project ID is locked in automatically, and we email you when that happens. You can change the list under Settings in the dashboard.

## What's in it

| File | What it does |
|---|---|
| `main.js` | Creates the map with `createMap`, sets the route length limit, wires the features, and switches map style and 3D terrain |
| `src/route.js` | Waypoints A and B, a reroute on every drag, travel modes, alternatives, the step list, elevation gain and GPX export |
| `src/search.js` | The From and To fields and "start from my location" |
| `src/geocoder.js` | Where you connect an address search. Coordinates work out of the box |
| `src/navigate.js` | Turn-by-turn guidance with voice and rerouting, from the GPS or a simulated drive |
| `src/offline.js` | Saves the view for offline use; lists, updates and deletes saved areas |
| `vite.config.js` | Serves the routing engine at `/wasm/` and copies it into `dist/` on build |
| `.env` | The project ID (public, so you can commit it) and the optional geocoder URL |

## Address search

RouteWasm doesn't include address search yet. The search fields accept coordinates such as `52.37, 4.90`. To search addresses, set `VITE_GEOCODER_URL` in `.env` to a geocoder that returns GeoJSON (Photon, Pelias, or Nominatim with `format=geojson`), or replace `geocode()` in `src/geocoder.js` with your provider's client. If you'd like search built in, on the same data and offline, vote for it at https://routewasm.dev/#roadmap.

## Long routes

`main.js` sets `maxDistanceKm: 100`. A longer request fails at once with `too_long`, so nobody downloads hundreds of MB of routing data by accident. Raise it (up to 400) if your users travel farther.

Docs: https://routewasm.dev/llms.txt
