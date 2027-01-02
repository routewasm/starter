import { createMap } from 'routewasm/map';
import 'maplibre-gl/dist/maplibre-gl.css';
import './style.css';
import { setupRoute } from './src/route.js';
import { setupSearch } from './src/search.js';
import { setupNavigation } from './src/navigate.js';
import { setupOffline } from './src/offline.js';

const STORAGE_KEY = 'routewasm_project_id';
const OFFLINE_AREA_KEY = 'routewasm_offline_area_id';
const ID_PATTERN = /^rw_[a-z]+_[A-Za-z0-9_]{4,64}$/;
const $ = (id) => /** @type {any} */ (document.getElementById(id));

function readStoredAreaId() {
  try {
    return localStorage.getItem(OFFLINE_AREA_KEY) || undefined;
  } catch {
    return undefined;
  }
}

function readStoredId() {
  try {
    return localStorage.getItem(STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function writeStoredId(id) {
  try {
    if (id) localStorage.setItem(STORAGE_KEY, id);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // storage may be disabled
  }
}

function resolveProjectId() {
  const fromUrl = new URLSearchParams(location.search).get('project')?.trim() || '';
  if (ID_PATTERN.test(fromUrl)) {
    writeStoredId(fromUrl);
    return fromUrl;
  }
  const fromStorage = readStoredId().trim();
  if (ID_PATTERN.test(fromStorage)) return fromStorage;
  const fromEnv = (import.meta.env.VITE_ROUTEWASM_PROJECT || '').trim();
  if (fromEnv && !fromEnv.includes('REPLACE_ME')) return fromEnv;
  return '';
}

let started = false;

async function start(projectId) {
  if (started) return;
  started = true;
  $('setup').hidden = true;
  $('controls').hidden = false;
  $('status').textContent = 'Loading map…';

  const rw = await createMap(/** @type {HTMLElement} */ (document.querySelector('#map')), {
    projectId,
    language: navigator.language || 'en-US',
    // vite.config.js serves the WASM modules from /wasm/ and copies them into the build.
    wasmUrl: new URL(`${import.meta.env.BASE_URL}wasm/`, location.href).href,
    style: 'osm',
    prefetchProfile: 'bike',
    offlineAreaId: readStoredAreaId(),
    map: { center: [4.9, 52.37], zoom: 13 },
  });

  const changeBtn = $('change-id');
  changeBtn.hidden = false;
  changeBtn.addEventListener('click', () => {
    writeStoredId('');
    const url = new URL(location.href);
    url.searchParams.delete('project');
    location.href = url.toString();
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

function showSetup() {
  $('setup').hidden = false;
  $('controls').hidden = true;
  $('status').textContent = 'Paste your project ID to start, or add it to .env.';
  const form = $('setup-form');
  const input = $('project-id');
  const errEl = $('setup-error');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const id = input.value.trim();
    if (!ID_PATTERN.test(id)) {
      errEl.textContent = 'Enter a valid project ID (starts with rw_live_…).';
      errEl.hidden = false;
      input.focus();
      return;
    }
    errEl.hidden = true;
    writeStoredId(id);
    start(id).catch((err) => {
      started = false;
      $('setup').hidden = false;
      $('controls').hidden = true;
      errEl.textContent = `Could not start: ${err.message}`;
      errEl.hidden = false;
    });
  });
}

const initialId = resolveProjectId();
if (initialId) {
  start(initialId).catch((err) => {
    started = false;
    showSetup();
    $('status').textContent = `Could not start map: ${err.message}`;
  });
} else {
  showSetup();
}
