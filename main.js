import { createMap } from 'routewasm/map';
import 'maplibre-gl/dist/maplibre-gl.css';
import './style.css';
import { setupRoute } from './src/route.js';
import { setupSearch } from './src/search.js';
import { setupNavigation } from './src/navigate.js';
import { setupOffline } from './src/offline.js';

// Set in .env. Get a project ID free at https://app.routewasm.dev/signup.
const projectId = import.meta.env.VITE_ROUTEWASM_PROJECT;
const $ = (id) => document.getElementById(id);

if (!projectId || projectId.includes('REPLACE_ME')) {
  $('status').textContent = 'Add your project ID to .env, then reload. Get one free at app.routewasm.dev/signup.';
} else {
  const rw = await createMap(document.querySelector('#map'), {
    projectId,
    // vite.config.js serves the routing engine from /wasm/ and copies it into the build.
    assets: new URL(`${import.meta.env.BASE_URL}wasm/`, location.href).href,
    style: 'osm',
    map: { center: [4.9, 52.37], zoom: 13 },
    // Most apps route within a city. A longer request fails at once instead of downloading
    // hundreds of MB of routing data. Raise or remove this if your users travel farther.
    maxDistanceKm: 100,
  });

  // Each feature lives in its own file under src/ and gets the same RouteWasm instance.
  const route = setupRoute(rw, { start: [4.885, 52.373], end: [4.915, 52.36] });
  setupSearch(rw, route);
  setupNavigation(rw, route);
  setupOffline(rw);

  $('style').addEventListener('change', () => rw.setStyle($('style').value));

  // Hill shading is on wherever the data has terrain. This switch also raises the ground.
  const relief = $('relief');
  relief.hidden = !rw.hasTerrain;
  relief.addEventListener('click', () => {
    const on = relief.getAttribute('aria-checked') !== 'true';
    relief.setAttribute('aria-checked', String(on));
    rw.setTerrain({ hillshade: true, threeD: on });
    // Raised ground costs much more to draw at a Retina screen's full resolution.
    rw.map.setPixelRatio(on ? Math.min(devicePixelRatio, 1.25) : devicePixelRatio);
    // Tilt once the terrain has loaded, so the camera doesn't end up under the ground.
    if (on) rw.map.once('idle', () => rw.map.easeTo({ pitch: 55 }));
    else rw.map.easeTo({ pitch: 0, bearing: 0 });
  });
}
