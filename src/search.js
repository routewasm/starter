import { geocode, hasGeocoder } from './geocoder.js';
import { icons } from './icons.js';

const $ = (id) => document.getElementById(id);

/** The From and To fields, the result list, and "start from my location". */
export function setupSearch(rw, route) {
  const results = $('results');
  const note = $('search-note');
  let pending = null;

  const clear = () => { results.hidden = true; results.replaceChildren(); };
  const say = (text) => { note.textContent = text; note.hidden = !text; };

  async function search(input, which) {
    pending?.abort();
    pending = new AbortController();
    const query = input.value.trim();
    if (query.length < 3) return clear();
    try {
      const places = await geocode(query, { near: rw.map.getCenter().toArray(), signal: pending.signal });
      if (!places.length) {
        clear();
        return say(hasGeocoder ? 'Nothing found.' : 'Type coordinates like "52.37, 4.90". To search addresses, connect a geocoder in src/geocoder.js.');
      }
      say('');
      results.replaceChildren(...places.map((place) => {
        const li = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = place.label;
        button.addEventListener('click', () => {
          input.value = place.label;
          clear();
          route.setPoint(which, place.lngLat);
        });
        li.append(button);
        return li;
      }));
      results.hidden = false;
    } catch (err) {
      if (err.name !== 'AbortError') say(`Search failed: ${err.message}`);
    }
  }

  for (const [id, which] of [['from', 'a'], ['to', 'b']]) {
    const input = $(id);
    let timer;
    // Wait for a pause in typing, so a geocoder isn't asked on every keystroke.
    input.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(() => search(input, which), 350);
    });
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') results.querySelector('button')?.click();
      if (event.key === 'Escape') clear();
    });
  }

  // The browser asks the user first. The position goes to the router in this tab and nowhere else.
  const locate = $('locate');
  locate.innerHTML = icons.locate;
  locate.addEventListener('click', () => {
    if (!navigator.geolocation) return say('This browser has no location access.');
    say('Finding you…');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        say('');
        $('from').value = 'My location';
        route.setPoint('a', [coords.longitude, coords.latitude]);
      },
      (error) => say(error.code === error.PERMISSION_DENIED ? 'Location access was declined.' : 'Couldn’t get your location.'),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  });
}
