// Onde o aparelho guarda as fotos: a fila de envio ("outbox") e uma cópia para ver sem
// internet ("cache"). No app é o IndexedDB; nos testes, a memória.
const STORES = ["outbox", "cache", "meta"];

export function createMemoryStore() {
  const data = Object.fromEntries(STORES.map(name => [name, new Map()]));
  return {
    async get(store, key) { return data[store].get(key) ?? null; },
    async put(store, key, value) { data[store].set(key, value); },
    async delete(store, key) { data[store].delete(key); },
    async entries(store) { return [...data[store]]; },
  };
}

export function createIndexedDbStore(name = "sessao-fotos") {
  let opening;
  const open = () => {
    opening ??= new Promise((resolve, reject) => {
      const request = indexedDB.open(name, 1);
      request.onupgradeneeded = () => STORES.forEach(store => request.result.createObjectStore(store));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    }).catch(error => { opening = undefined; throw error; });
    return opening;
  };

  const run = async (store, mode, work) => {
    const db = await open();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(store, mode);
      const result = work(transaction.objectStore(store));
      transaction.oncomplete = () => resolve(result());
      transaction.onerror = transaction.onabort = () => reject(transaction.error);
    });
  };

  return {
    get: (store, key) => run(store, "readonly", s => { const r = s.get(key); return () => r.result ?? null; }),
    put: (store, key, value) => run(store, "readwrite", s => { s.put(value, key); return () => undefined; }),
    delete: (store, key) => run(store, "readwrite", s => { s.delete(key); return () => undefined; }),
    entries: store => run(store, "readonly", s => {
      const keys = s.getAllKeys();
      const values = s.getAll();
      return () => keys.result.map((key, i) => [key, values.result[i]]);
    }),
  };
}
