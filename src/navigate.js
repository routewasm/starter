import maplibregl from 'maplibre-gl';
import { createNavigator, createSimulator, createSpeechVoice, keepScreenOn, watchPosition } from 'routewasm/nav';
import { km } from './route.js';

const $ = (id) => /** @type {any} */ (document.getElementById(id));

/** Turn-by-turn guidance, from the GPS or from a simulated drive along the route. */
export function setupNavigation(rw, route) {
  let session = null;
  let startSeq = 0;

  const puck = document.createElement('div');
  puck.className = 'puck';
  const marker = new maplibregl.Marker({ element: puck, rotationAlignment: 'map' });

  async function start(simulated) {
    if (session || !route.current) return;
    const mySeq = ++startSeq;
    const plan = route.current;
    const voice = createSpeechVoice({ language: 'en-US' });
    voice.unlock(); // must happen inside the tap, or iOS stays silent
    const screen = await keepScreenOn().catch(() => null);
    if (mySeq !== startSeq) { screen?.release(); return; }
    const nav = createNavigator(plan, {
      router: rw.router,
      language: 'en-US',
      windowMeters: 50_000,
      lookaheadMeters: 15_000,
    });
    await nav.ready;
    if (mySeq !== startSeq) { nav.destroy(); screen?.release(); return; }

    const geom = await plan.geometry({ exact: true });
    if (mySeq !== startSeq) { nav.destroy(); screen?.release(); return; }
    /** @type {Array<[number, number]>} */
    const coords = Array.from({ length: geom.count }, (_, i) => [geom.coords[i * 2], geom.coords[i * 2 + 1]]);
    const simulator = simulated ? createSimulator(coords, { noise: 3, rate: 2 }) : null;
    const source = simulator ?? watchPosition();

    route.lock(true);
    document.body.classList.add('navigating');
    $('banner').hidden = false;
    const startPt = plan.waypoints[0].location;
    marker.setLngLat([startPt[0], startPt[1]]).addTo(rw.map);

    const offUpdate = nav.on('update', (state) => {
      if (state.status === 'loading') {
        $('banner-instruction').textContent = 'Preparing route…';
        return;
      }
      $('banner-distance').textContent = state.nextStep ? km(state.distanceToNext) : '';
      $('banner-instruction').textContent = state.nextStep?.instruction ?? 'Follow the route';
      const eta = new Date(Date.now() + state.durationRemaining * 1000);
      $('status').textContent = `${km(state.distanceRemaining)} left · arriving ${eta.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
      if (state.location) {
        /** @type {[number, number]} */
        const loc = [state.location[0], state.location[1]];
        marker.setLngLat(loc).setRotation(state.bearing);
        rw.map.easeTo({ center: loc, bearing: state.bearing, pitch: 50, zoom: 16.5, duration: 900, easing: (t) => t });
      }
      if (state.status === 'arrived') {
        stop();
        $('status').textContent = 'You have arrived.';
      }
    });

    const offStep = nav.on('step', (state) => {
      const text = state.step?.verbal?.pre ?? state.step?.instruction;
      if (text) void voice.speak(text, { lang: 'en-US' });
    });

    const offReroute = nav.on('reroute', ({ plan: nextPlan }) => {
      route.show(nextPlan);
      if (simulator) {
        void nextPlan.geometry({ exact: true }).then((g) => {
          /** @type {Array<[number, number]>} */
          const nextCoords = Array.from({ length: g.count }, (_, i) => [g.coords[i * 2], g.coords[i * 2 + 1]]);
          simulator.setPath(nextCoords);
        });
      }
    });

    session = { nav, unsubs: [offUpdate, offStep, offReroute], source, screen, voice };
    source.start(
      (position) => nav.update(position),
      (error) => { stop(); $('status').textContent = `No GPS position: ${error.message}`; },
    );
  }

  function stop() {
    startSeq++;
    if (!session) return;
    session.source.stop();
    session.voice.cancel();
    for (const off of session.unsubs) off();
    session.nav.destroy();
    session.screen?.release();
    session = null;
    marker.remove();
    route.lock(false);
    document.body.classList.remove('navigating');
    $('banner').hidden = true;
    rw.map.easeTo({ pitch: 0, bearing: 0 });
    if (route.current) rw.map.fitBounds([[route.current.bbox[0], route.current.bbox[1]], [route.current.bbox[2], route.current.bbox[3]]], { padding: 80 });
  }

  const guard = (simulated) => () => start(simulated).catch((err) => {
    stop();
    $('status').textContent = `Couldn’t start navigation: ${err.message}`;
  });
  $('go').addEventListener('click', guard(false));
  $('simulate').addEventListener('click', guard(true));
  $('nav-stop').addEventListener('click', stop);
}
