// Address search is not part of RouteWasm yet, so this file is where you connect a geocoder.
// (Want it built in, on the same map data and offline? Vote at https://routewasm.dev/#roadmap.)
//
// Out of the box the search fields understand coordinates ("52.37, 4.90"). To search addresses,
// set VITE_GEOCODER_URL in .env to an endpoint that takes ?q= and answers with GeoJSON features,
// as Photon, Pelias and Nominatim (format=geojson) do, or replace geocode() with your
// provider's client. Check your provider's terms before searching on every keystroke.

const endpoint = import.meta.env.VITE_GEOCODER_URL;
export const hasGeocoder = Boolean(endpoint);

/** "52.37, 4.90" → [4.90, 52.37]. Latitude first, as people write it. */
export function parseCoordinates(text) {
  const match = /^\s*(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)\s*$/.exec(text);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? [lng, lat] : null;
}

/** Returns up to five places: [{ label, lngLat: [lng, lat] }]. `near` biases results where supported. */
export async function geocode(query, { near, signal } = {}) {
  const coordinates = parseCoordinates(query);
  if (coordinates) return [{ label: query.trim(), lngLat: coordinates }];
  if (!endpoint) return [];

  const url = new URL(endpoint, location.href);
  url.searchParams.set('q', query);
  url.searchParams.set('limit', '5');
  if (near) {
    url.searchParams.set('lon', near[0].toFixed(4));
    url.searchParams.set('lat', near[1].toFixed(4));
  }
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`The geocoder answered ${response.status}`);
  const { features = [] } = await response.json();
  return features.slice(0, 5).map(({ geometry, properties: p = {} }) => ({
    label: p.label || p.display_name || [p.name, p.street, p.city, p.country].filter(Boolean).join(', '),
    lngLat: geometry.coordinates,
  }));
}
