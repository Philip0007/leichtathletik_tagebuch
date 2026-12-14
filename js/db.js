// db.js – kleiner IndexedDB-Wrapper (Promises), keine Fremdbibliothek.
// Stores: sessions, competitions, exercises, templates, settings
// Schema-Änderungen immer als neuer Block in onupgradeneeded (oldVersion < N), damit Updates nie Daten löschen.

const DB_NAME = 'wurftagebuch';
const DB_VERSION = 1;
let dbPromise = null;

export function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = e => {
      const db = req.result;
      if (e.oldVersion < 1) {
        db.createObjectStore('sessions', { keyPath: 'id' }).createIndex('date', 'date');
        db.createObjectStore('competitions', { keyPath: 'id' }).createIndex('date', 'date');
        db.createObjectStore('exercises', { keyPath: 'id' });
        db.createObjectStore('templates', { keyPath: 'id' });
        db.createObjectStore('settings', { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

/** Führt fn(store) in einer Transaktion aus und löst nach deren Abschluss mit dem Request-Ergebnis auf. */
async function run(storeName, mode, fn) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    let result;
    const rq = fn(tx.objectStore(storeName));
    if (rq) rq.onsuccess = () => { result = rq.result; };
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export const getAll = store => run(store, 'readonly', s => s.getAll());
export const get = (store, key) => run(store, 'readonly', s => s.get(key));
export const put = (store, value) => run(store, 'readwrite', s => s.put(value));
export const del = (store, key) => run(store, 'readwrite', s => s.delete(key));
export const clear = store => run(store, 'readwrite', s => s.clear());
export const putMany = (store, values) => run(store, 'readwrite', s => { values.forEach(v => s.put(v)); });

export const STORES = ['sessions', 'competitions', 'exercises', 'templates', 'settings'];

export function uid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

/** Bittet iOS/Safari, die Daten nicht automatisch zu löschen. */
export async function requestPersistence() {
  try { if (navigator.storage?.persist) return await navigator.storage.persist(); } catch { /* ignorieren */ }
  return false;
}
