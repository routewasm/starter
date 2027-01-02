import maplibregl from 'maplibre-gl';
import { toGPX } from 'routewasm';
import { icons } from './icons.js';

const $ = (id) => /** @type {any} */ (document.getElementById(id));
const PROFILES = [['bike', 'Bike'], ['walk', 'Walk'], ['hike', 'Hike'], ['car', 'Car']];

export const km = (m) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m / 10) * 10} m`);
export const minutes = (s) => (s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min` : `${Math.max(1, Math.round(s / 60))} min`);

/** Two draggable waypoints and the route between them. Returns what the other features need. */
export function setupRoute(rw, { start, end }) {
  let profile = 'bike';
  let current = null;
  let locked = false; // true while navigating: the navigator owns the route then
  let reqSeq = 0;
  let ctrl = null;
  const listeners = [];

  const pin = (label, lngLat) => {
    const el = document.createElement('div');
    el.className = `pin ${label.toLowerCase()}`;
    el.textContent = label;
    const marker = new maplibregl.Marker({ element: el, draggable: true }).setLngLat(lngLat).addTo(rw.map);
    marker.on('drag', () => update(true));
    marker.on('dragend', () => update(false));
    return marker;
  };
  const a = pin('A', start);
  const b = pin('B', end);

  async function show(plan, { preview = false } = {}) {
    current = plan;
    await rw.showPlan(plan);
    $('summary').textContent = `${km(plan.distance)} · ${minutes(plan.duration)}`;
    for (const id of ['go', 'simulate', 'gpx']) $(id).disabled = false;
    listeners.forEach((fn) => fn(plan));
    if (preview) return;
    const [steps, elev] = await Promise.all([
      plan.directions({ range: { fromMeters: 0, toMeters: Math.min(plan.distance, 100_000) } }).catch(() => []),
      plan.elevation({ intervalMeters: 50 }).catch(() => null),
    ]);
    if (current !== plan) return;
    const climb = elev ? ` · ${Math.round(elev.ascent)} m up` : '';
    $('summary').textContent = `${km(plan.distance)} · ${minutes(plan.duration)}${climb}`;
    $('steps').replaceChildren(...steps.map((step) => {
      const li = document.createElement('li');
      li.textContent = step.distance ? `${step.instruction} (${km(step.distance)})` : step.instruction;
      return li;
    }));
  }

  let first = true;
  async function update(preview = false) {
    if (locked) return;
    ctrl?.abort();
    ctrl = new AbortController();
    const seq = ++reqSeq;
    const started = performance.now();
    if (current) rw.setRoutePending(true);
    try {
      const plan = await rw.router.plan({
        waypoints: [a.getLngLat().toArray(), b.getLngLat().toArray()],
        profile,
        alternatives: preview ? 0 : 1,
        signal: ctrl.signal,
      });
      if (seq !== reqSeq) return;
      await show(plan, { preview });
      const ms = Math.max(1, Math.round(performance.now() - started));
      $('status').textContent = first ? `First route in ${ms} ms.` : `Computed in ${ms} ms on this device.`;
      first = false;
    } catch (err) {
      if (err.name === 'AbortError' || err.code === 'aborted') return;
      rw.setRoutePending(false);
      $('status').textContent = `No route: ${err.message}`;
    }
  }

  rw.map.on('click', 'routewasm-route-alt-line', async (event) => {
    if (locked || !current?.alternatives?.length) return;
    event.preventDefault();
    const index = event.features?.[0]?.properties?.index;
    if (index == null) return;
    const promoted = await rw.selectAlternative(Number(index));
    if (promoted) void show(promoted);
  });
  // Anywhere else on the map moves B there.
  rw.map.on('click', (event) => {
    if (locked || event.defaultPrevented) return;
    b.setLngLat(event.lngLat);
    void update(false);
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
      void update(false);
    });
    return button;
  }));

  $('gpx').addEventListener('click', async () => {
    if (!current) return;
    const [geom, elev] = await Promise.all([
      current.geometry({ exact: true }),
      current.elevation({ intervalMeters: 50 }).catch(() => undefined),
    ]);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([toGPX(current, geom, { name: 'Route', elevation: elev })], { type: 'application/gpx+xml' }));
    link.download = 'route.gpx';
    link.click();
    URL.revokeObjectURL(link.href);
  });

  void update(false);

  return {
    get current() { return current; },
    get profile() { return profile; },
    get start() { return a; },
    get end() { return b; },
    setPoint(which, lngLat) {
      if (which === 'a') a.setLngLat(lngLat);
      else b.setLngLat(lngLat);
      void update(false);
    },
    setEndpoints(from, to) {
      if (from) a.setLngLat(from);
      if (to) b.setLngLat(to);
      void update(false);
    },
    show(plan) { void show(plan); },
    lock(on) { locked = on; a.setDraggable(!on); b.setDraggable(!on); },
    onChange(fn) { listeners.push(fn); },
  };
}
