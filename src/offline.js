import { icons } from './icons.js';

const $ = (id) => /** @type {any} */ (document.getElementById(id));
const OFFLINE_AREA_KEY = 'routewasm_offline_area_id';
const mb = (bytes) => `${Math.max(1, Math.round(bytes / 1048576))} MB`;

function saveActiveAreaId(id) {
  try {
    if (id) localStorage.setItem(OFFLINE_AREA_KEY, id);
    else localStorage.removeItem(OFFLINE_AREA_KEY);
  } catch {
    // storage may be disabled
  }
}

/** Plan and save what's on screen into OPFS (`rw.offline`) and manage saved areas. */
export function setupOffline(rw) {
  const save = $('save');
  const view = () => {
    const b = rw.map.getBounds();
    return [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
  };

  async function label() {
    try {
      const { totalBytes } = await rw.router.planArea(view(), ['car', 'bike', 'walk']);
      save.textContent = `Save this view offline (${mb(totalBytes)})`;
    } catch {
      save.textContent = 'Save this view offline';
    }
  }

  async function list() {
    const ids = await rw.offline.listAreas();
    const active = rw.offline.activeAreaId;
    $('areas').replaceChildren(...ids.map((id) => {
      const li = document.createElement('li');
      const name = document.createElement('span');
      name.textContent = id === active ? `${id} (active)` : id;
      li.append(name);
      if (id !== active) {
        const useBtn = document.createElement('button');
        useBtn.type = 'button';
        useBtn.className = 'icon';
        useBtn.title = 'Activate offline area';
        useBtn.textContent = 'Use';
        useBtn.addEventListener('click', async () => {
          await rw.offline.useArea(id);
          await rw.router.useOfflineArea?.(id);
          saveActiveAreaId(id);
          $('status').textContent = `Using offline area ${id}.`;
          await list();
        });
        li.append(useBtn);
      }
      li.append(action(icons.trash, 'Delete', async () => {
        await rw.offline.deleteArea(id);
        if (rw.offline.activeAreaId === null) saveActiveAreaId(null);
        await list();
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
      const id = `area-${Date.now()}`;
      const area = await rw.offline.downloadArea({
        id,
        bbox: view(),
        profiles: ['car', 'bike', 'walk'],
        locales: ['en-US'],
        onProgress: ({ loadedBytes, totalBytes }) => {
          save.textContent = totalBytes ? `Saving… ${Math.round((loadedBytes / totalBytes) * 100)}%` : 'Saving…';
        },
      });
      saveActiveAreaId(id);
      $('status').textContent = `Saved ${mb(area.bytes)}. Routes inside it now work without a connection.`;
    } catch (err) {
      $('status').textContent = `Couldn’t save: ${err.message}`;
    } finally {
      save.disabled = false;
      void label();
      void list();
    }
  });

  rw.map.on('moveend', () => void label());
  void label();
  void list().catch((err) => {
    $('status').textContent = `Could not list offline areas: ${err?.message || err}`;
  });
}
