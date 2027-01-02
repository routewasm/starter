import { geocode } from './geocoder.js';
import { icons } from './icons.js';

const $ = (id) => /** @type {any} */ (document.getElementById(id));

/** Wires the From/To search inputs, result list, and browser geolocation button. */
export function setupSearch(rw, route) {
  const results = $('results');
  const note = $('search-note');
  let pending = null;

  function clear() {
    results.hidden = true;
    results.replaceChildren();
  }

  function say(text) {
    note.textContent = text;
    note.hidden = !text;
  }

  async function search(input, which) {
    pending?.abort();
    pending = new AbortController();
    const query = input.value.trim();
    if (query.length < 2) {
      clear();
      return;
    }

    try {
      const bounds = rw.map.getBounds();
      const places = await geocode(rw, query, {
        near: rw.map.getCenter().toArray(),
        viewport: [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()],
        signal: pending.signal,
      });

      if (!places.length) {
        clear();
        say('No matches found.');
        return;
      }

      say('');
      results.replaceChildren(
        ...places.map((place) => {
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
        }),
      );
      results.hidden = false;
    } catch (err) {
      if (err.name !== 'AbortError' && err.code !== 'aborted') {
        say(`Search failed: ${err.message}`);
      }
    }
  }

  for (const [id, which] of [['from', 'a'], ['to', 'b']]) {
    const input = $(id);
    let timer = 0;

    input.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        void search(input, which);
      }, 150);
    });

    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') results.querySelector('button')?.click();
      if (event.key === 'Escape') clear();
    });
  }

  const locate = $('locate');
  locate.innerHTML = icons.locate;
  locate.addEventListener('click', () => {
    if (!navigator.geolocation) {
      say('This browser has no location access.');
      return;
    }

    say('Finding you…');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        say('');
        $('from').value = 'My location';
        route.setPoint('a', [coords.longitude, coords.latitude]);
      },
      (error) => {
        say(error.code === error.PERMISSION_DENIED ? 'Location access was declined.' : 'Could not get your location.');
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  });
}
