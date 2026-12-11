import { icons } from './icons.js';

const $ = (id) => document.getElementById(id);
const mb = (bytes) => `${Math.max(1, Math.round(bytes / 1e6))} MB`;

/** Save what's on screen (map, routing data, fonts and icons) and manage the saved areas. */
export function setupOffline(rw) {
  const save = $('save');
  const view = () => rw.map.getBounds().toArray().flat(); // west, south, east, north

  async function label() {
    try {
      const { bytes } = await rw.offline.estimate(view());
      save.textContent = `Save this view offline (${mb(bytes)})`;
    } catch {
      save.textContent = 'Save this view offline';
    }
  }

  async function list() {
    const areas = await rw.offline.areas();
    $('areas').replaceChildren(...areas.map((area) => {
      const li = document.createElement('li');
      const name = document.createElement('button');
      name.type = 'button';
      name.className = 'link';
      name.textContent = `${area.name} · ${mb(area.bytes)}${area.complete ? '' : ' · unfinished'}`;
      name.addEventListener('click', () => rw.map.fitBounds(area.bbox, { padding: 20 }));
      li.append(name);

      // An area from before the latest data release: fetch only the tiles that changed.
      if (area.stale || !area.complete) {
        li.append(action(icons.refresh, area.complete ? 'Update' : 'Resume', async (button) => {
          button.disabled = true;
          await (area.complete ? rw.offline.update(area.id) : rw.offline.resume(area.id));
          list();
        }));
      }
      li.append(action(icons.trash, 'Delete', async () => {
        await rw.offline.delete(area.id);
        list();
      }));
      return li;
    }));
  }

  function action(icon, title, run) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'icon';
    button.title = title;
    button.setAttribute('aria-label', title);
    button.innerHTML = icon;
    button.addEventListener('click', () => run(button).catch((err) => { $('status').textContent = `${title} failed: ${err.message}`; }));
    return button;
  }

  save.addEventListener('click', async () => {
    save.disabled = true;
    try {
      const area = await rw.offline.downloadArea(view(), {
        name: `Area ${new Date().toLocaleDateString()}`,
        onProgress: ({ receivedBytes, totalBytes }) => {
          save.textContent = totalBytes ? `Saving… ${Math.round((receivedBytes / totalBytes) * 100)}%` : 'Saving…';
        },
      });
      $('status').textContent = `Saved ${mb(area.bytes)}. Routes inside it now work without a connection.`;
    } catch (err) {
      $('status').textContent = `Couldn’t save: ${err.message}`;
    } finally {
      save.disabled = false;
      label();
      list();
    }
  });

  rw.map.on('moveend', label);
  label();
  list().catch(() => {});
}
