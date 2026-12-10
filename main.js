import { createMap } from 'routewasm/map';
import 'maplibre-gl/dist/maplibre-gl.css';
import './style.css';

// Set in .env. Get a project ID free at https://app.routewasm.dev/signup.
const projectId = import.meta.env.VITE_ROUTEWASM_PROJECT;
const status = document.querySelector('#status');

if (!projectId || projectId.includes('REPLACE_ME')) {
  status.textContent = 'Add your project ID to .env, then reload. Get one free at app.routewasm.dev/signup.';
} else {
  const rw = await createMap(document.querySelector('#map'), {
    projectId,
    // vite.config.js serves the routing engine from /wasm/ and copies it into the build.
    assets: new URL(`${import.meta.env.BASE_URL}wasm/`, location.href).href,
    map: { center: [4.9, 52.37], zoom: 13 },
  });
  status.textContent = 'Click the map to set a start, then a destination.';

  // Each click moves the route: the last two clicks are its ends.
  const points = [];
  rw.map.on('click', async (event) => {
    points.push([event.lngLat.lng, event.lngLat.lat]);
    if (points.length > 2) points.shift();
    if (points.length < 2) return;
    try {
      const route = await rw.routing.route({ waypoints: points, profile: 'bike' });
      rw.showRoute(route);
      status.textContent = `${(route.distance / 1000).toFixed(1)} km by bike, about ${Math.round(route.duration / 60)} min. Worked out on this device.`;
    } catch (err) {
      if (err.name !== 'AbortError') status.textContent = `No route: ${err.message}`;
    }
  });
}
