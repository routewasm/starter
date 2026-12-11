import maplibregl from 'maplibre-gl';
import { createSimulator, createSpeechVoice, keepScreenOn, watchPosition } from 'routewasm';
import { km } from './route.js';

const $ = (id) => document.getElementById(id);

/** Turn-by-turn guidance, from the GPS or from a simulated drive along the route. */
export function setupNavigation(rw, route) {
  let session = null;

  const puck = document.createElement('div');
  puck.className = 'puck';
  const marker = new maplibregl.Marker({ element: puck, rotationAlignment: 'map' });

  async function start(simulated) {
    if (session || !route.current) return;
    // Instructions with speed limits need a fresh route; the dragged one doesn't carry them.
    const started = await rw.routing.route({ waypoints: route.current.waypoints, profile: route.profile, speedLimits: true });
    const voice = createSpeechVoice({ language: started.language });
    voice.unlock(); // must happen inside the tap, or iOS stays silent
    const screen = await keepScreenOn().catch(() => null);
    const nav = rw.navigate(started, { voice });
    const source = simulated ? createSimulator(started, { noise: 3, rate: 2 }) : watchPosition();

    route.lock(true);
    route.show(started);
    document.body.classList.add('navigating');
    $('banner').hidden = false;
    marker.setLngLat(started.waypoints[0]).addTo(rw.map);

    nav.on('update', (state) => {
      $('banner-distance').textContent = state.next ? km(state.distanceToNext) : '';
      $('banner-instruction').textContent = state.next?.instruction ?? 'Follow the route';
      $('status').textContent = `${km(state.distanceRemaining)} left · arriving ${new Date(state.eta).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
      marker.setLngLat(state.location).setRotation(state.bearing);
      rw.map.easeTo({ center: state.location, bearing: state.bearing, pitch: 50, zoom: 16.5, duration: 900, easing: (t) => t });
    });
    // Off the route, a new one is computed on the device. Draw it, and steer the simulator onto it.
    nav.on('reroute', ({ route: next }) => {
      route.show(next);
      if (simulated) source.setPath(next);
    });
    nav.on('arrive', () => {
      stop();
      $('status').textContent = 'You have arrived.';
    });

    session = { nav, source, screen, voice };
    source.start(
      (position) => nav.update(position),
      (error) => { stop(); $('status').textContent = `No GPS position: ${error.message}`; },
    );
  }

  function stop() {
    if (!session) return;
    session.source.stop();
    session.nav.destroy();
    session.screen?.release();
    session = null;
    marker.remove();
    route.lock(false);
    document.body.classList.remove('navigating');
    $('banner').hidden = true;
    rw.map.easeTo({ pitch: 0, bearing: 0 });
    if (route.current) rw.map.fitBounds(route.current.bbox, { padding: 80 });
  }

  const guard = (simulated) => () => start(simulated).catch((err) => {
    stop();
    $('status').textContent = `Couldn’t start navigation: ${err.message}`;
  });
  $('go').addEventListener('click', guard(false));
  $('simulate').addEventListener('click', guard(true));
  $('nav-stop').addEventListener('click', stop);
}
