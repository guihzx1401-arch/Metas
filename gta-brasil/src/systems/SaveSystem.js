// Salvamentos persistentes em IndexedDB (fallback: localStorage).
const DB_NAME = 'gta-brasil';
const STORE = 'saves';
export const SLOTS = ['slot1', 'slot2', 'slot3', 'auto'];

let dbPromise = null;
function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') return resolve(null);
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
  return dbPromise;
}

function tx(db, mode, fn) {
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const store = t.objectStore(STORE);
    const req = fn(store);
    t.oncomplete = () => resolve(req ? req.result : undefined);
    t.onerror = () => reject(t.error);
  });
}

export const SaveSystem = {
  async save(slot, data) {
    const payload = { ...data, slot, savedAt: Date.now() };
    const db = await openDB();
    if (db) await tx(db, 'readwrite', (s) => s.put(payload, slot));
    else localStorage.setItem(`${DB_NAME}:${slot}`, JSON.stringify(payload));
    return payload;
  },
  async load(slot) {
    const db = await openDB();
    if (db) return (await tx(db, 'readonly', (s) => s.get(slot))) || null;
    const raw = localStorage.getItem(`${DB_NAME}:${slot}`);
    return raw ? JSON.parse(raw) : null;
  },
  async remove(slot) {
    const db = await openDB();
    if (db) await tx(db, 'readwrite', (s) => s.delete(slot));
    else localStorage.removeItem(`${DB_NAME}:${slot}`);
  },
  async list() {
    const out = {};
    for (const s of SLOTS) out[s] = await this.load(s);
    return out;
  },
  async latest() {
    const all = await this.list();
    let best = null;
    for (const v of Object.values(all)) if (v && (!best || v.savedAt > best.savedAt)) best = v;
    return best;
  },
};
