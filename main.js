import { createMap } from 'routewasm/map';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import './style.css';

// Set in .env. Get a project ID free at https://app.routewasm.dev/signup.
const projectId = import.meta.env.VITE_ROUTEWASM_PROJECT;
const $ = (id) => document.getElementById(id);
const status = $('status');

if (!projectId || projectId.includes('REPLACE_ME')) {
  status.textContent = 'Add your project ID to .env, then reload. Get one free at app.routewasm.dev/signup.';
} else {
  const rw = await createMap(document.querySelector('#map'), {
    projectId,
    // vite.config.js serves the routing engine from /wasm/ and copies it into the build.
    assets: new URL(`${import.meta.env.BASE_URL}wasm/`, location.href).href,
    map: { center: [4.9, 52.37], zoom: 13 },
  });

  // Two draggable waypoints. The route is computed again on every drag event, in this tab.
  const pin = (label, lngLat) => {
    const el = document.createElement('div');
    el.className = 'pin';
    el.textContent = label;
    const marker = new maplibregl.Marker({ element: el, draggable: true }).setLngLat(lngLat).addTo(rw.map);
    marker.on('drag', update);
    marker.on('dragend', update);
    return marker;
  };
  const a = pin('A', [4.885, 52.373]);
  const b = pin('B', [4.915, 52.36]);

  let first = true;
  async function update() {
    const started = performance.now();
    try {
      // The same key on every call: a newer drag replaces a request still waiting behind the
      // running one, which then rejects with an AbortError.
      const route = await rw.routing.route({
        waypoints: [a.getLngLat().toArray(), b.getLngLat().toArray()],
        profile: $('profile').value,
        key: 'drag',
      });
      rw.showRoute(route);
      const ms = Math.round(performance.now() - started);
      // The first route also downloads the engine and the area's routing data; later ones don't.
      const timing = first ? `first route in ${ms} ms, including the download` : `computed in ${ms} ms on this device, no routing server`;
      first = false;
      status.textContent = `${(route.distance / 1000).toFixed(1)} km, ${Math.round(route.duration / 60)} min · ${timing}`;
    } catch (err) {
      if (err.name !== 'AbortError') status.textContent = `No route: ${err.message}`;
    }
  }

  // Click the map to move B there.
  rw.map.on('click', (event) => {
    b.setLngLat(event.lngLat);
    update();
  });
  $('profile').addEventListener('change', update);
  $('style').addEventListener('change', () => rw.setStyle($('style').value));

  // Save what's on screen for offline use: map, routing data, fonts and icons.
  const view = () => rw.map.getBounds().toArray().flat();
  const save = $('save');
  const label = async () => {
    const { bytes } = await rw.offline.estimate(view());
    save.textContent = `Save this view offline (${Math.round(bytes / 1e6)} MB)`;
  };
  rw.map.on('moveend', () => label().catch(() => {}));
  label().catch(() => {});
  save.addEventListener('click', async () => {
    save.disabled = true;
    try {
      const area = await rw.offline.downloadArea(view(), {
        name: 'Starter view',
        onProgress: ({ receivedBytes, totalBytes }) => {
          save.textContent = totalBytes ? `Saving… ${Math.round((receivedBytes / totalBytes) * 100)}%` : 'Saving…';
        },
      });
      save.textContent = `Saved (${Math.round(area.bytes / 1e6)} MB). Go offline and reload.`;
    } catch (err) {
      save.textContent = `Couldn’t save: ${err.message}`;
    } finally {
      save.disabled = false;
    }
  });

  update();
}
