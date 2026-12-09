// A read/write transaction also serializes first use across tabs of this origin.
export async function getBrowserId() {
  try {
    return await new Promise((resolve, reject) => {
      const open = indexedDB.open('abi-browser', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('identity');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const transaction = db.transaction('identity', 'readwrite');
        const store = transaction.objectStore('identity');
        const read = store.get('id');
        let id;
        read.onsuccess = () => {
          id = read.result;
          if (!id) {
            id = crypto.randomUUID();
            store.add(id, 'id');
          }
        };
        transaction.oncomplete = () => { db.close(); resolve(id); };
        transaction.onabort = () => { db.close(); reject(transaction.error); };
      };
    });
  } catch {
    throw new Error('Zum Speichern muss dein Browser Website-Daten zulassen.');
  }
}
