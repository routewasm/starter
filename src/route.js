import maplibregl from 'maplibre-gl';
import { toGPX } from 'routewasm';
import { icons } from './icons.js';

const $ = (id) => document.getElementById(id);
const PROFILES = [['bike', 'Bike'], ['walk', 'Walk'], ['hike', 'Hike'], ['car', 'Car']];

export const km = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m / 10) * 10} m`);
export const minutes = (s) => (s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min` : `${Math.max(1, Math.round(s / 60))} min`);

/** Two draggable waypoints and the route between them. Returns what the other features need. */
export function setupRoute(rw, { start, end }) {
  let profile = 'bike';
  let current = null;
  let locked = false; // true while navigating: the navigator owns the route then
  const listeners = [];

  const pin = (label, lngLat) => {
    const el = document.createElement('div');
    el.className = `pin ${label.toLowerCase()}`;
    el.textContent = label;
    const marker = new maplibregl.Marker({ element: el, draggable: true }).setLngLat(lngLat).addTo(rw.map);
    // Fast geometry-only preview during drags; full turn-by-turn route on drop.
    marker.on('drag', () => update(true));
    marker.on('dragend', () => update(false));
    return marker;
  };
  const a = pin('A', start);
  const b = pin('B', end);

  function show(route) {
    current = route;
    rw.showRoute(route);
    const climb = route.elevation ? ` · ${Math.round(route.elevation.ascent)} m up` : '';
    $('summary').textContent = `${km(route.distance)} · ${minutes(route.duration)}${climb}`;
    $('steps').replaceChildren(...route.steps.map((step) => {
      const li = document.createElement('li');
      li.textContent = step.distance ? `${step.instruction} (${km(step.distance)})` : step.instruction;
      return li;
    }));
    for (const id of ['go', 'simulate', 'gpx']) $(id).disabled = false;
    listeners.forEach((fn) => fn(route));
  }

  let first = true;
  async function update(geometryOnly = false) {
    if (locked) return;
    const started = performance.now();
    if (current) rw.setRoutePending(true);
    try {
      // The same key on every call: a newer drag replaces a request still waiting behind the
      // running one, which then rejects with an AbortError.
      const route = await rw.routing.route(
        {
          waypoints: [a.getLngLat().toArray(), b.getLngLat().toArray()],
          profile,
          alternatives: geometryOnly ? 0 : 1,
          geometryOnly,
          key: 'drag',
        },
        {
          onProgress: ({ phase, downloadedBytes }) => {
            if (!first) return;
            $('status').textContent = `Downloading route (${phase} · ${(downloadedBytes / 1e6).toFixed(1)} MB)…`;
          },
        },
      );
      show(route);
      const ms = Math.round(performance.now() - started);
      // The first route also downloads the engine and the area's routing data; later ones don't.
      $('status').textContent = first ? `First route in ${ms} ms, including the download.` : `Computed in ${ms} ms on this device.`;
      first = false;
    } catch (err) {
      if (err.name === 'AbortError') return;
      rw.setRoutePending(false);
      // err.code says what went wrong: 'no_route', 'no_snap', 'too_long', 'offline_missing_data'…
      $('status').textContent = err.code === 'too_long' ? `Too far for this app: ${err.message}.` : `No route: ${err.message}`;
    }
  }

  // Grey lines are alternatives; tapping one swaps it with the main route.
  rw.map.on('click', 'routewasm-route-alt', (event) => {
    if (locked || !current) return;
    event.preventDefault();
    const chosen = current.alternatives[event.features[0].properties.index];
    show({ ...chosen, alternatives: [{ ...current, alternatives: [] }] });
  });
  // Anywhere else on the map moves B there.
  rw.map.on('click', (event) => {
    if (locked || event.defaultPrevented) return;
    b.setLngLat(event.lngLat);
    update();
  });

  $('profiles').replaceChildren(...PROFILES.map(([id, label]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('role', 'radio');
    button.setAttribute('aria-checked', String(id === profile));
    button.innerHTML = `${icons[id]}<span>${label}</span>`;
    button.addEventListener('click', () => {
      profile = id;
      for (const other of $('profiles').children) other.setAttribute('aria-checked', String(other === button));
      update();
    });
    return button;
  }));

  $('gpx').addEventListener('click', () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([toGPX(current, { name: 'Route' })], { type: 'application/gpx+xml' }));
    link.download = 'route.gpx';
    link.click();
    URL.revokeObjectURL(link.href);
  });

  update();

  return {
    get current() { return current; },
    get profile() { return profile; },
    /** Move A or B, then route again and bring both into view. */
    async setPoint(which, lngLat) {
      (which === 'a' ? a : b).setLngLat(lngLat);
      await update();
      if (current) rw.map.fitBounds(current.bbox, { padding: 80, maxZoom: 16 });
    },
    /** The navigator calls these: lock while it runs, and show the routes it computes. */
    lock(on) {
      locked = on;
      a.setDraggable(!on);
      b.setDraggable(!on);
    },
    show,
    onChange(fn) { listeners.push(fn); },
  };
}
