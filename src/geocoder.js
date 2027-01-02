// Coordinates and on-device place search backed by rw.search (with optional external fallback).

/** Parses "52.37, 4.90" (latitude first) into [lng, lat]. */
export function parseCoordinates(text) {
  const match = /^\s*(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)\s*$/.exec(text);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? [lng, lat] : null;
}

/**
 * Returns up to five matching places as `{ label, lngLat }` using on-device search.
 * @param {any} rw
 * @param {string} query
 * @param {{ near?: [number, number], viewport?: [number, number, number, number], signal?: AbortSignal }} [opts]
 */
export async function geocode(rw, query, opts = {}) {
  const { near, viewport, signal } = opts;
  const coordinates = parseCoordinates(query);
  if (coordinates) {
    return [{ label: query.trim(), lngLat: coordinates }];
  }

  const hits = await rw.search.suggest(query, { near, viewport, limit: 5, signal });
  return hits.map((hit) => ({
    label: hit.subtitle ? `${hit.name}, ${hit.subtitle}` : hit.name,
    lngLat: hit.entrance ?? hit.location,
  }));
}
