// Stores demo-mode file contents in IndexedDB (localStorage is too small for photos).
// Falls back to memory when IndexedDB is unavailable, so the app still works but files will not survive a refresh.

const DB_NAME = 'rsad-demo-files';
const STORE = 'blobs';
const memory = new Map<string, Blob>();

function open(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') return resolve(null);
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function putBlob(id: string, blob: Blob): Promise<void> {
  const db = await open();
  if (!db) { memory.set(id, blob); return; }
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(blob, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Could not save the file in this browser.'));
  });
  db.close();
}

export async function getBlob(id: string): Promise<Blob | null> {
  const db = await open();
  if (!db) return memory.get(id) ?? null;
  const out = await new Promise<Blob | null>((resolve) => {
    const req = db.transaction(STORE, 'readonly').objectStore(STORE).get(id);
    req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null);
    req.onerror = () => resolve(null);
  });
  db.close();
  return out;
}

export async function clearBlobs(): Promise<void> {
  memory.clear();
  const db = await open();
  if (!db) return;
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
  db.close();
}
