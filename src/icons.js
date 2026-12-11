// Small inline icons. They take the text colour of whatever they sit in.
const svg = (body) => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const icons = {
  bike: svg('<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l4-8h5l3 8M10 8l4 8M9 5h3"/>'),
  walk: svg('<circle cx="13" cy="4.5" r="1.6"/><path d="M9 21l2.5-6-2-3 1-4.5 3 1.5 2 3 2.5 1M10.5 7.5L7.5 9.5 7 13M13.5 14.5l2 2.5.5 4"/>'),
  hike: svg('<circle cx="12" cy="4.5" r="1.6"/><path d="M8.5 21l2.5-6-1.5-3 1-4.5 3 1.5 1.5 3M13 14.5l2 2.5.5 4M18 9v12M10.5 7.5L8 9v3.5"/>'),
  car: svg('<path d="M4 16v-3l2-5h12l2 5v3M4 16h16M4 16v2M20 16v2M6.5 13h.01M17.5 13h.01"/>'),
  locate: svg('<circle cx="12" cy="12" r="3.5"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/>'),
  trash: svg('<path d="M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7"/>'),
  refresh: svg('<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5v4h-4"/>'),
};
