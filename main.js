import { createMap } from 'routewasm/map';
import 'maplibre-gl/dist/maplibre-gl.css';
import './style.css';
import { setupRoute } from './src/route.js';
import { setupSearch } from './src/search.js';
import { setupNavigation } from './src/navigate.js';
import { setupOffline } from './src/offline.js';

const STORAGE_KEY = 'routewasm_project_id';
const ID_PATTERN = /^rw_[a-z]+_[A-Za-z0-9]{4,64}$/;
const $ = (id) => document.getElementById(id);

// Maps browser tags like "en-BG" or "de-AT" to a locale compiled into routewasm 1.2.x.
const LOCALES = {
  'ar-sa': 'ar-SA', ar: 'ar-SA', 'bg-bg': 'bg-BG', bg: 'bg-BG',
  'ca-es': 'ca-ES', ca: 'ca-ES', 'cs-cz': 'cs-CZ', cs: 'cs-CZ',
  'da-dk': 'da-DK', da: 'da-DK', 'de-de': 'de-DE', de: 'de-DE',
  'el-gr': 'el-GR', el: 'el-GR', 'en-au': 'en-AU', au: 'en-AU',
  'en-gb': 'en-GB', 'en-us-x-pirate': 'en-US-x-pirate', 'en-x-pirate': 'en-US-x-pirate',
  'en-us': 'en-US', en: 'en-US', 'es-es': 'es-ES', es: 'es-ES',
  'et-ee': 'et-EE', et: 'et-EE', 'fi-fi': 'fi-FI', fi: 'fi-FI',
  'fr-fr': 'fr-FR', fr: 'fr-FR', 'hi-in': 'hi-IN', hi: 'hi-IN',
  'hu-hu': 'hu-HU', hu: 'hu-HU', 'it-it': 'it-IT', it: 'it-IT',
  'ja-jp': 'ja-JP', ja: 'ja-JP', 'ko-kr': 'ko-KR', ko: 'ko-KR',
  'mn-mn': 'mn-MN', mn: 'mn-MN', 'nb-no': 'nb-NO', nb: 'nb-NO', no: 'nb-NO',
  'nl-nl': 'nl-NL', nl: 'nl-NL', 'pl-pl': 'pl-PL', pl: 'pl-PL',
  'pt-br': 'pt-BR', 'pt-pt': 'pt-PT', pt: 'pt-PT', 'ro-ro': 'ro-RO', ro: 'ro-RO',
  'ru-ru': 'ru-RU', ru: 'ru-RU', 'sk-sk': 'sk-SK', sk: 'sk-SK',
  'sl-si': 'sl-SI', sl: 'sl-SI', 'sv-se': 'sv-SE', sv: 'sv-SE',
  'tr-tr': 'tr-TR', tr: 'tr-TR', 'uk-ua': 'uk-UA', uk: 'uk-UA',
  'vi-vn': 'vi-VN', vi: 'vi-VN',
};

function pickLanguage() {
  let tag = (navigator.language || 'en-US').trim().replace(/_/g, '-').toLowerCase();
  while (tag) {
    if (LOCALES[tag]) return LOCALES[tag];
    const cut = tag.lastIndexOf('-');
    if (cut <= 0) break;
    tag = tag.slice(0, cut);
  }
  return 'en-US';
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

  const rw = await createMap(document.querySelector('#map'), {
    projectId,
    language: pickLanguage(),
    // vite.config.js serves the routing engine from /wasm/ and copies it into the build.
    assets: new URL(`${import.meta.env.BASE_URL}wasm/`, location.href).href,
    style: 'osm',
    prefetch: 'viewport',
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
